"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

/**
 * Left photographic panel for the login page. The cards show real NEXUS
 * behaviour (stock ledger and order states) instead of invented metrics.
 */
export function LoginVisual() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const show = () => video.classList.add("is-on");
    if (video.readyState >= 2) show();
    else video.addEventListener("loadeddata", show, { once: true });
    return () => video.removeEventListener("loadeddata", show);
  }, []);

  return (
    <section className="visual" aria-label="NEXUS workspace preview">
      <div
        className="photo"
        role="img"
        aria-label="Golden-hour clifftop meadow with a white lighthouse above the sea"
      >
        <video
          ref={videoRef}
          className="bgvid"
          src="/auth/lighthouse.mp4"
          poster="/auth/lighthouse.jpg"
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          aria-hidden="true"
        />
      </div>

      <div className="cluster">
        <article className="card balance" aria-label="Stock ledger">
          <span className="dot" aria-hidden="true" />
          <p className="label">Stock ledger</p>
          <p className="amount">In sync.</p>
          <p className="delta">On hand − reserved</p>
          <Link className="more" href="/#platform">
            See the ledger ↗
          </Link>
        </article>

        <article className="card glass" aria-label="Order states">
          <div className="tx tx1">
            <p className="name">Reserved</p>
            <p className="when">Stock holds on order</p>
            <p className="amt">01</p>
          </div>
          <div className="rule r1" />
          <div className="tx tx2">
            <p className="name">Confirmed</p>
            <p className="when">Sandbox payment clears</p>
            <p className="amt">02</p>
          </div>
          <div className="rule r2" />
          <div className="tx tx3">
            <p className="name">Shipped</p>
            <p className="when">Reservation released</p>
            <p className="amt">03</p>
          </div>
          <div className="notice">
            <p>Each step posts to the ledger</p>
            <Link href="/#operations">How it works ↗</Link>
          </div>
        </article>

        <article className="card vcard" aria-label="NEXUS workspace">
          <div className="meta">
            <span>Workspace</span>
            <span>Commerce ops</span>
          </div>
          <div className="mark" aria-hidden="true">
            nexus
          </div>
        </article>
      </div>

      <h2 className="hey">
        Hey,
        <em>it&apos;s NEXUS!</em>
      </h2>
    </section>
  );
}
