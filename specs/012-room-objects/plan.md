# Implementation Plan: Content Lives on the Room's Objects

**Branch**: `012-room-objects` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

## Approach

An object has a rectangle in the room (`ROOM_OBJECTS` in `src/lib/studio-scene.ts`) and an element
in the page (`[data-room-object]`, with its anchor `[data-room-anchor]`). At rest the camera is
solved from the element: the one camera from which the painted rectangle covers the anchor on
screen. So the page scrolls normally and the room follows it. While the camera travels, the element
gets the difference as a translate + scale, so it looks hung on the wall.

Far away, a painted stand-in of the object is part of the scene (Adham can stand in front of it);
it hands over to the element during the approach.

## Constitution Check

I pass (HTML in flow) · II pass (physical room, text in its own direction) · III pass · IV pass ·
V pass (native dialogs, lists, buttons) · VI to be measured · VII pass · VIII pass.
