"""Build a disposable production-v1 database for browser upgrade checks."""
import sys
from datetime import date
from pathlib import Path
from alembic import command
from alembic.config import Config
from backend.db import make_engine
from backend.schemas import ActivityCreate, ContactCreate, DealCreate, OrganizationCreate
from backend.services.records import archive, change_stage, create_activity, create_contact, create_deal, create_organization

path = Path(sys.argv[1])
engine = make_engine(path)
config = Config('alembic.ini')
with engine.begin() as conn:
    config.attributes['connection'] = conn
    command.upgrade(config, '71e8e32999d3')
    org = create_organization(conn, OrganizationCreate(name='Upgrade preserved organization'))
    contact = create_contact(conn, ContactCreate(name='Upgrade preserved contact', organization_id=org['id'], status='customer'))
    deal = create_deal(conn, DealCreate(name='Upgrade preserved deal', organization_id=org['id'], main_contact_id=contact['id'], stage='new', value_cents=12345, expected_close_date=date(2030,1,1)))
    change_stage(conn, deal['id'], 'proposal', 0)
    second = create_deal(conn, DealCreate(name='Upgrade ordered deal', organization_id=org['id'], main_contact_id=contact['id'], stage='proposal', probability=37, value_cents=98765, expected_close_date=date(2030,2,1)))
    change_stage(conn, second['id'], 'proposal', 0)
    create_activity(conn, ActivityCreate(type='note', deal_id=deal['id'], description='Upgrade completed task', occurred_at='2026-06-11T12:00:00Z', follow_up_date=date(2026,6,12), done=True))
    archive(conn, 'organizations', org['id'])
engine.dispose()
