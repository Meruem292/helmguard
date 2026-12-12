import React, { useEffect, useId, useRef } from "react";

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  headerBadge?: React.ReactNode;
  children: React.ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  title,
  description,
  headerBadge,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    const supportsClosedBy =
      typeof HTMLDialogElement !== "undefined" &&
      "closedBy" in HTMLDialogElement.prototype;

    if (!supportsClosedBy) {
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      }
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      className="hg-dialog"
      aria-labelledby={titleId}
      style={{ position: "fixed", inset: 0, margin: "auto" }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div style={{ padding: "var(--hg-space-lg)" }}>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "0.75rem",
            paddingBottom: "0.85rem",
            marginBottom: "var(--hg-space-md)",
            borderBottom: "1px solid var(--hg-border)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
            {headerBadge}
            <div style={{ minWidth: 0 }}>
              <h1
                id={titleId}
                style={{
                  margin: 0,
                  fontSize: "var(--hg-text-lg)",
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.25,
                }}
              >
                {title}
              </h1>
              {description && (
                <p
                  style={{
                    margin: "0.25rem 0 0",
                    fontSize: "var(--hg-text-xs)",
                    color: "var(--hg-text-muted)",
                  }}
                >
                  {description}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            className="hg-btn hg-btn-secondary"
            onClick={onClose}
            aria-label="Close dialog"
            style={{
              minHeight: "36px",
              minWidth: "36px",
              padding: "0.25rem 0.65rem",
              fontSize: "var(--hg-text-xs)",
              borderRadius: "var(--hg-radius-sm)",
            }}
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
