import sys
import logging
import threading
from pathlib import Path
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

# Add ml folder to sys.path so we can import data_collection.py
backend_dir = Path(__file__).parent
project_root = backend_dir.parent
ml_dir = project_root / "ml"
if str(ml_dir) not in sys.path:
    sys.path.append(str(ml_dir))

import data_collection
from race_data import load_race_data

logger = logging.getLogger(__name__)

# Create a global scheduler instance
scheduler = BackgroundScheduler()

# Track whether an update is currently running
_update_lock = threading.Lock()
_update_running = False


def run_data_collection_job():
    """Job that runs the INCREMENTAL data collection and clears the cache."""
    global _update_running

    if not _update_lock.acquire(blocking=False):
        logger.info("Data collection already in progress — skipping.")
        return

    try:
        _update_running = True
        logger.info("Starting incremental race data collection...")

        new_count = data_collection.collect_new_races_only()

        if new_count > 0:
            # Clear the lru_cache so the new CSV is loaded on the next request
            load_race_data.cache_clear()
            logger.info(f"Successfully collected {new_count} new race(s) and cleared cache.")
        else:
            logger.info("No new races to collect.")
    except Exception as e:
        logger.error(f"Error during automated race data collection: {e}")
    finally:
        _update_running = False
        _update_lock.release()


def run_full_collection_job():
    """Job that runs the FULL data collection pipeline (all seasons)."""
    global _update_running

    if not _update_lock.acquire(blocking=False):
        logger.info("Data collection already in progress — skipping.")
        return

    try:
        _update_running = True
        logger.info("Starting full data collection...")
        data_collection.collect_all_data()
        load_race_data.cache_clear()
        logger.info("Full data collection complete and cache cleared.")
    except Exception as e:
        logger.error(f"Error during full data collection: {e}")
    finally:
        _update_running = False
        _update_lock.release()


def is_update_running() -> bool:
    """Check if a data update is currently in progress."""
    return _update_running


def _startup_check():
    """Run an incremental check on startup (in a background thread)."""
    try:
        # Small delay to let the server fully start and avoid reload conflicts
        import time
        time.sleep(5)
        logger.info("Running startup race data check...")
        run_data_collection_job()
    except Exception as e:
        logger.error(f"Startup check failed (non-fatal): {e}")


def start_scheduler():
    """Start the APScheduler with the defined jobs."""
    if not scheduler.running:
        # 1. Weekly Monday at 02:00 UTC (safety net)
        scheduler.add_job(
            run_data_collection_job,
            trigger=CronTrigger(day_of_week='mon', hour=2, minute=0, timezone='UTC'),
            id='weekly_race_data_update',
            name='Weekly F1 Race Data Update',
            replace_existing=True
        )

        # 2. Tuesday at 06:00 UTC (post-race: most races are Sunday)
        scheduler.add_job(
            run_data_collection_job,
            trigger=CronTrigger(day_of_week='tue', hour=6, minute=0, timezone='UTC'),
            id='post_race_data_update',
            name='Post-Race F1 Data Update (Tuesday)',
            replace_existing=True
        )

        scheduler.start()
        logger.info("Background scheduler started. Scheduled: Monday 02:00 UTC + Tuesday 06:00 UTC.")

        # 3. Startup check — run immediately in a background thread
        #    (don't block the server from starting)
        thread = threading.Thread(target=_startup_check, daemon=True)
        thread.start()


def stop_scheduler():
    """Stop the APScheduler."""
    if scheduler.running:
        scheduler.shutdown()
        logger.info("Background scheduler stopped.")
