"""The events of the signed-in user, as a stream.

The browser opens one `text/event-stream` connection and receives the events of
the user, then asks the API for what changed: the stream carries the news, not the
data. The browser reconnects on its own when the connection drops.
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse

from app.core.context import RequestContext
from app.core.errors import RateLimitedError
from app.core.events import MAX_STREAMS_PER_USER, Event, hub
from app.deps import get_context

router = APIRouter(prefix="/v1/events", tags=["events"])

# How long the client waits before reconnecting, in milliseconds.
RETRY_MS = 3000

# How long the server waits for an event before sending a ping, in seconds: the
# ping keeps the connection alive through the proxies that close an idle stream.
PING_SECONDS = 20


def _frame(event_type: str, data: dict[str, object]) -> str:
    """One event of the stream, in the format the browser expects: the type
    travels inside the payload."""
    payload = json.dumps({"type": event_type, **data}, ensure_ascii=False)
    return f"data: {payload}\n\n"


@router.get("")
async def stream_events(
    request: Request,
    context: Annotated[RequestContext, Depends(get_context)],
) -> StreamingResponse:
    """The stream of events of the caller: only their own events are sent."""
    user_id = context.user_id
    if hub.subscriber_count(user_id) >= MAX_STREAMS_PER_USER:
        raise RateLimitedError(
            "Demasiadas conexiones de eventos abiertas.",
            headers={"Retry-After": "5"},
        )

    async def generator() -> AsyncIterator[str]:
        # The queue is opened here, inside the generator, and the whole body is
        # wrapped: a client that disconnects during the handshake would otherwise
        # leave the subscription in the hub forever.
        queue = hub.subscribe(user_id)
        try:
            yield f"retry: {RETRY_MS}\n\n"
            # The first frame says the stream is alive, so the browser does not
            # think it is still connecting.
            yield _frame("ready", {"user_id": str(user_id)})
            while True:
                if await request.is_disconnected():
                    break
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=PING_SECONDS)
                except TimeoutError:
                    # A ping is an SSE comment: the browser ignores it and the
                    # connection stays open.
                    yield ": ping\n\n"
                    continue
                yield _frame(event.type, event.data)
        finally:
            hub.unsubscribe(user_id, queue)

    return StreamingResponse(
        generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            # The proxies that buffer the response would break the stream.
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/status")
async def stream_status(
    context: Annotated[RequestContext, Depends(get_context)],
) -> dict[str, object]:
    """How many connections the caller has open. For the diagnostics."""
    user_id = context.user_id
    return {"connections": hub.subscriber_count(user_id)}


__all__ = ["Event", "router"]
