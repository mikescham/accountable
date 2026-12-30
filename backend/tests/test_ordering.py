from datetime import date
import pytest
from sqlalchemy import select
from backend.errors import DomainError
from backend.schema import deals, stage_events
from backend.schemas import DealCreate
from backend.services.records import change_stage, create_deal
from backend.tests.test_transitions import setup_deal


def test_pipe_02_insert_reorder_and_clamp(database):
    with database.begin() as conn:
        first, _ = setup_deal(conn, probability=47)
        ids = [first["id"]]
        for name in ("B", "C"):
            row = create_deal(
                conn,
                DealCreate(
                    name=name,
                    organization_id=first["organization_id"],
                    main_contact_id=first["main_contact_id"],
                    stage="new",
                    value_cents=1,
                    expected_close_date=date(2026, 6, 20),
                ),
            )
            ids.append(row["id"])
        change_stage(conn, ids[2], "new", 0)
        assert conn.execute(
            select(deals.c.id).order_by(deals.c.position)
        ).scalars().all() == [ids[2], ids[0], ids[1]]
        change_stage(conn, ids[2], "proposal", 99)
        change_stage(conn, ids[0], "proposal", 0)
        assert conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == "proposal")
            .order_by(deals.c.position)
        ).scalars().all() == [ids[0], ids[2]]
        assert len(conn.execute(select(stage_events)).all()) == 2
        with pytest.raises(DomainError):
            change_stage(conn, ids[0], "new", -1)
        assert conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == "proposal")
            .order_by(deals.c.position)
        ).scalars().all() == [ids[0], ids[2]]


def test_pipe_02_concurrent_moves_preserve_unique_order(database):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier
    from backend.db import write_transaction

    with database.begin() as conn:
        first, _ = setup_deal(conn)
        ids = [first["id"]]
        for name in ("B", "C", "D"):
            ids.append(
                create_deal(
                    conn,
                    DealCreate(
                        name=name,
                        organization_id=first["organization_id"],
                        main_contact_id=first["main_contact_id"],
                        stage="new",
                        value_cents=1,
                        expected_close_date=date(2026, 6, 20),
                    ),
                )["id"]
            )
    barrier = Barrier(3)

    def move(ident):
        barrier.wait(timeout=5)
        with write_transaction(database) as conn:
            change_stage(conn, ident, "new", 0)

    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(move, ids[1:]))
    with database.connect() as conn:
        rows = conn.execute(
            select(deals.c.id, deals.c.position)
            .where(deals.c.stage == "new")
            .order_by(deals.c.position)
        ).all()
        assert {row.id for row in rows} == set(ids)
        assert [row.position for row in rows] == [0, 1, 2, 3]


def test_data_06_failed_stage_event_rolls_back_deal_and_order(database):
    from sqlalchemy import event
    from backend.db import write_transaction

    with database.begin() as conn:
        first, _ = setup_deal(conn, probability=37)
        before = dict(
            conn.execute(select(deals).where(deals.c.id == first["id"]))
            .mappings()
            .one()
        )

    def fail_event(_conn, _cursor, statement, _parameters, _context, _executemany):
        if statement.lstrip().upper().startswith("INSERT INTO STAGE_EVENTS"):
            raise RuntimeError("injected event failure")

    event.listen(database, "before_cursor_execute", fail_event)
    try:
        with (
            pytest.raises(RuntimeError, match="injected"),
            write_transaction(database) as conn,
        ):
            change_stage(conn, first["id"], "won", 0)
    finally:
        event.remove(database, "before_cursor_execute", fail_event)
    with database.connect() as conn:
        after = dict(
            conn.execute(select(deals).where(deals.c.id == first["id"]))
            .mappings()
            .one()
        )
        assert after == before
        assert conn.execute(select(stage_events)).all() == []
