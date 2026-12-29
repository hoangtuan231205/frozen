export interface HudRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface HudPointerEventLike {
  readonly pointerId: number;
  readonly pointerType: string;
  readonly isPrimary: boolean;
  readonly clientX: number;
  readonly clientY: number;
}

export interface HudClickEventLike {
  readonly pointerId?: number;
  readonly pointerType?: string;
  readonly detail: number;
}

export interface HudButtonController {
  onPointerDown(event: Pick<HudPointerEventLike, "pointerId" | "pointerType" | "isPrimary">): void;
  onPointerUp(event: HudPointerEventLike, rect: HudRect): boolean;
  onPointerCancel(event: Pick<HudPointerEventLike, "pointerId">): void;
  onClick(event: HudClickEventLike): boolean;
}

function isTouchOrPen(pointerType: string | undefined): boolean {
  return pointerType === "touch" || pointerType === "pen";
}

function isInsideRect(x: number, y: number, rect: HudRect): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/**
 * Source-based HUD button activation state machine (no time-based click suppression).
 * - Touch/pen activates on primary pointerup inside the button rect.
 * - Any compatibility click synthesized from a handled or rejected/cancelled touch/pen
 *   gesture is ignored by matching its source (pointerType + pointerId).
 * - Mouse clicks, keyboard Enter/Space, and independent activations are never blocked.
 */
export function createHudButtonController(onActivate: () => void): HudButtonController {
  let pressedTouchPointerId: number | null = null;
  let settledTouchPointerId: number | null = null;

  return {
    onPointerDown(event): void {
      if (!event.isPrimary) return;

      if (isTouchOrPen(event.pointerType)) {
        pressedTouchPointerId = event.pointerId;
        settledTouchPointerId = null;
      } else {
        // Independent mouse interaction starts cleanly without inheriting touch state.
        settledTouchPointerId = null;
      }
    },

    onPointerCancel(event): void {
      if (pressedTouchPointerId === event.pointerId) {
        pressedTouchPointerId = null;
        settledTouchPointerId = event.pointerId;
      }
    },

    onPointerUp(event, rect): boolean {
      if (
        !isTouchOrPen(event.pointerType) ||
        !event.isPrimary ||
        pressedTouchPointerId !== event.pointerId
      ) {
        return false;
      }

      pressedTouchPointerId = null;
      // Record this touch/pen pointer as settled whether inside (activated) or outside (rejected),
      // so any compatibility click synthesized for the same gesture is ignored.
      settledTouchPointerId = event.pointerId;

      if (!isInsideRect(event.clientX, event.clientY, rect)) {
        return false;
      }

      onActivate();
      return true;
    },

    onClick(event): boolean {
      if (isTouchOrPen(event.pointerType)) {
        if (event.pointerId === settledTouchPointerId) {
          settledTouchPointerId = null;
          return false;
        }
        // Compatibility click without matching pointerId (e.g. browser synthesized touch click
        // with pointerId <= 0 right after a settled touch gesture).
        if (
          settledTouchPointerId !== null &&
          (event.pointerId === undefined || event.pointerId <= 0)
        ) {
          settledTouchPointerId = null;
          return false;
        }
      } else if (
        event.pointerType === undefined &&
        settledTouchPointerId !== null &&
        event.detail > 0
      ) {
        // Legacy fallback for browsers where click is a plain MouseEvent without pointerType.
        settledTouchPointerId = null;
        return false;
      }

      onActivate();
      return true;
    },
  };
}
