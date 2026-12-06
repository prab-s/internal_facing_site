import asyncio
from types import SimpleNamespace

from backend import main


def entry(number):
    return main.SetupLogEntryResponse(id=number, timestamp='2026-12-06T00:00:00+13:00',
        level='INFO', logger='test', message=f'line {number}', formatted=f'line {number}')


def test_sse_has_reconnect_cursor():
    assert main.setup_log_sse_payload(entry(42)).startswith('id: 42\nevent: log\ndata: ')


def test_stream_initial_tail_and_reconnect(monkeypatch):
    monkeypatch.setattr(main, 'LOG_SEQUENCE', 500)
    monkeypatch.setattr(main, 'get_recent_setup_log_entries', lambda limit: [entry(n) for n in range(501-limit, 501)])
    monkeypatch.setattr(main, 'get_setup_log_entries_after_id', lambda cursor: [entry(n) for n in range(cursor+1, 501)])

    async def initial(headers):
        response = await main.stream_setup_logs(SimpleNamespace(headers=headers), after_id=0)
        iterator = response.body_iterator
        result = await anext(iterator)
        await iterator.aclose()
        return result

    fresh = asyncio.run(initial({}))
    assert fresh.count('event: log') == 250
    assert 'id: 251\n' in fresh
    resumed = asyncio.run(initial({'last-event-id': '498'}))
    assert resumed.count('event: log') == 2
    assert 'id: 499\n' in resumed
    assert asyncio.run(initial({'last-event-id': '999'})).count('event: log') == 250
    assert asyncio.run(initial({'last-event-id': 'bad'})).count('event: log') == 250


def test_new_logs_delivered_on_next_poll(monkeypatch):
    monkeypatch.setattr(main, 'LOG_SEQUENCE', 1)
    monkeypatch.setattr(main, 'get_recent_setup_log_entries', lambda limit: [entry(1)])
    monkeypatch.setattr(main, 'get_setup_log_entries_after_id', lambda cursor: [entry(2)] if cursor == 1 else [])
    delays = []

    async def sleep(delay):
        delays.append(delay)

    async def connected():
        return False

    monkeypatch.setattr(main.asyncio, 'sleep', sleep)

    async def consume():
        response = await main.stream_setup_logs(SimpleNamespace(headers={}, is_disconnected=connected), after_id=0)
        iterator = response.body_iterator
        assert 'id: 1\n' in await anext(iterator)
        assert 'id: 2\n' in await anext(iterator)
        # Advance until heartbeat so we can inspect the polling interval.
        times = iter([0, 0, 16, 16])
        monkeypatch.setattr(main.time, 'monotonic', lambda: next(times, 16))
        assert await anext(iterator) == ': keep-alive\n\n'
        await iterator.aclose()

    asyncio.run(consume())
    assert delays and all(delay == 0.1 for delay in delays)
