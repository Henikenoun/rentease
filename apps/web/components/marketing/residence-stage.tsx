"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { usePointerTilt } from "@/hooks/use-pointer-tilt";
import {
  countUnits,
  countOccupiedUnits,
  occupancyRate,
  showcaseResidences,
  type ResidenceFloor,
} from "@/lib/marketing-residences";

/**
 * L'espace est protégé : AuthGate renvoie vers /connexion?retour=… quand la
 * session est absente. Aucun contrôle d'authentification n'est refait ici.
 */
const PORTFOLIO_PATH = "/espace/biens";

/** Durée d'affichage d'une résidence. Reprise telle quelle par la jauge CSS. */
const ROTATION_MS = 6000;

function occupiedIn(floor: ResidenceFloor): number {
  return floor.units.filter((unit) => unit.status === "occupied").length;
}

function describeFloor(floor: ResidenceFloor): string {
  const occupied = occupiedIn(floor);
  const plural = occupied > 1 ? "s" : "";
  return `${floor.label} — ${occupied} logement${plural} occupé${plural} sur ${floor.units.length}`;
}

export function ResidenceStage() {
  const [index, setIndex] = useState(0);
  const [focusedLevel, setFocusedLevel] = useState<number | null>(null);
  // Suspension le temps d'une lecture rapprochée : elle se lève d'elle-même
  // dès que le pointeur quitte la scène.
  const [inspecting, setInspecting] = useState(false);
  const [autoplay, setAutoplay] = useState(true);
  const sceneRef = usePointerTilt<HTMLDivElement>();

  const residence = showcaseResidences[index] ?? showcaseResidences[0];
  const focusedFloor = residence.floors.find((floor) => floor.level === focusedLevel) ?? null;
  const running = autoplay && !inspecting;

  useEffect(() => {
    setAutoplay(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % showcaseResidences.length);
    }, ROTATION_MS);
    return () => window.clearTimeout(timer);
  }, [index, running]);

  const releaseInspection = () => {
    setInspecting(false);
    setFocusedLevel(null);
  };

  return (
    <div className="residence-stage" data-accent={residence.accent}>
      <div
        className="residence-stage__scene"
        ref={sceneRef}
        onMouseEnter={() => setInspecting(true)}
        onMouseLeave={releaseInspection}
        onFocusCapture={() => setInspecting(true)}
        onBlurCapture={releaseInspection}
      >
        <span className="residence-stage__ambient" aria-hidden="true" />

        <div
          className="residence-tower"
          key={residence.id}
          style={{ "--floor-count": residence.floors.length } as CSSProperties}
        >
          {residence.floors.map((floor) => (
            <button
              className="residence-floor"
              key={floor.level}
              type="button"
              style={{ "--floor-index": floor.level } as CSSProperties}
              aria-pressed={focusedLevel === floor.level}
              aria-label={describeFloor(floor)}
              onMouseEnter={() => setFocusedLevel(floor.level)}
              onFocus={() => setFocusedLevel(floor.level)}
              onClick={() => setFocusedLevel(floor.level)}
            >
              <span className="residence-floor__slab" aria-hidden="true">
                <span className="residence-floor__units">
                  {floor.units.map((unit) => (
                    <i key={unit.reference} data-status={unit.status} />
                  ))}
                </span>
              </span>
              <span className="residence-floor__tag" aria-hidden="true">
                <b>{floor.level === 0 ? "RDC" : floor.level}</b>
              </span>
            </button>
          ))}
        </div>

        <span className="residence-stage__cursor" aria-hidden="true">
          {focusedFloor ? (
            <>
              <b>{focusedFloor.label}</b>
              <em>
                {occupiedIn(focusedFloor)} occupés · {focusedFloor.units.length} lots
              </em>
            </>
          ) : (
            <>
              <b>{residence.name}</b>
              <em>Survolez un étage</em>
            </>
          )}
        </span>
      </div>

      <div className="residence-bar">
        <div className="residence-marquee">
          <div className="residence-marquee__identity">
            <span className="residence-marquee__place">
              <MapPin size={13} aria-hidden="true" />
              {residence.city}
            </span>
            <h2 key={residence.id}>{residence.name}</h2>
          </div>

          <dl className="residence-marquee__stats">
            <div>
              <dt>Niveaux</dt>
              <dd>{residence.floors.length}</dd>
            </div>
            <div>
              <dt>Logements</dt>
              <dd>{countUnits(residence)}</dd>
            </div>
            <div>
              <dt>Occupation</dt>
              <dd>{occupancyRate(residence)}%</dd>
            </div>
          </dl>

          <Link
            className="button button--primary residence-marquee__cta"
            href={PORTFOLIO_PATH}
            aria-label={`Plus d’informations sur ${residence.name}`}
          >
            Plus d’informations
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <p className="residence-bar__live" role="status">
          {focusedFloor
            ? describeFloor(focusedFloor)
            : `${residence.name}, ${residence.city} — ${countOccupiedUnits(residence)} logements occupés sur ${countUnits(residence)}`}
        </p>

        <div className="residence-rail" data-paused={!running} role="group" aria-label="Choisir une résidence">
          {showcaseResidences.map((item, position) => (
            <button
              className="residence-rail__item"
              key={item.id}
              type="button"
              data-accent={item.accent}
              aria-pressed={position === index}
              onClick={() => setIndex(position)}
            >
              <span className="residence-rail__label">{item.name}</span>
              <span className="residence-rail__gauge" aria-hidden="true">
                {position === index && (
                  <i
                    key={residence.id}
                    style={{ "--rotation-ms": `${ROTATION_MS}ms` } as CSSProperties}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
