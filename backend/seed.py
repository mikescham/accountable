"""Initialize once or explicitly reset in one transaction."""

from sqlalchemy import func, select
from backend.schema import (
    activities,
    app_state,
    contacts,
    deals,
    organizations,
    stage_events,
)
from backend.sample_data import insert_samples

TABLES = (stage_events, activities, deals, contacts, organizations)


def initialize_samples(engine):
    with engine.begin() as connection:
        initialized = connection.execute(
            select(app_state.c.initialized).where(app_state.c.id == 1)
        ).scalar_one()
        if initialized:
            return False
        if any(
            connection.execute(select(func.count()).select_from(table)).scalar_one()
            for table in TABLES
        ):
            raise RuntimeError(
                "Uninitialized database contains records; inspect it before proceeding"
            )
        insert_samples(connection)
        connection.execute(
            app_state.update().where(app_state.c.id == 1).values(initialized=True)
        )
    return True


def reset_samples(engine):
    with engine.begin() as connection:
        for table in TABLES:
            connection.execute(table.delete())
        insert_samples(connection)
        connection.execute(
            app_state.update().where(app_state.c.id == 1).values(initialized=True)
        )


def main():
    from backend.runtime import application_database

    with application_database(initialize=False) as engine:
        reset_samples(engine)
    print("Sample dataset restored.")


if __name__ == "__main__":
    main()
