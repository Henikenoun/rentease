"use client";

import { ArrowLeft, ArrowRight, Check, Compass, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { User } from "@/types/domain";

const TOUR_KEY = "rentease:workspace-tour:v2";

const managerSteps = [
  {
    title: "Commencez par la file d’attention",
    copy: "Le tableau de bord place les urgences, retards et échéances en premier.",
  },
  {
    title: "Ouvrez chaque fiche",
    copy: "Biens, contrats et demandes possèdent une vue détaillée avec leur histoire complète.",
  },
  {
    title: "Gardez toujours le dernier mot",
    copy: "L’assistant prépare et explique. Une confirmation reste nécessaire avant toute action.",
  },
];

const tenantSteps = [
  {
    title: "Votre quotidien en un coup d’œil",
    copy: "Retrouvez votre prochaine échéance, votre contrat et vos demandes dès l’accueil.",
  },
  {
    title: "Suivez chaque intervention",
    copy: "La chronologie vous indique qui intervient, quand et ce qui a été résolu.",
  },
  {
    title: "Décrivez simplement votre besoin",
    copy: "L’assistant vous pose les bonnes questions et prépare la demande avant votre confirmation.",
  },
];

export function ProductTour({ user }: { user: User }) {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const steps = user.role === "TENANT" ? tenantSteps : managerSteps;

  useEffect(() => {
    const id = window.setTimeout(() => {
      setVisible(window.localStorage.getItem(`${TOUR_KEY}:${user.id}`) !== "done");
    }, 500);
    return () => window.clearTimeout(id);
  }, [user.id]);

  const close = () => {
    window.localStorage.setItem(`${TOUR_KEY}:${user.id}`, "done");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="product-tour-layer" role="presentation">
      <section
        className="product-tour"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-tour-title"
      >
        <div className="product-tour__top">
          <span className="product-tour__icon">
            <Compass size={21} />
          </span>
          <span>
            Découverte · {step + 1}/{steps.length}
          </span>
          <button className="icon-button" type="button" aria-label="Fermer la visite" onClick={close}>
            <X size={17} />
          </button>
        </div>
        <div className="product-tour__progress" aria-hidden="true">
          {steps.map((_, index) => (
            <i className={index <= step ? "active" : ""} key={index} />
          ))}
        </div>
        <h2 id="product-tour-title">{steps[step]?.title}</h2>
        <p>{steps[step]?.copy}</p>
        <div className="product-tour__actions">
          {step > 0 ? (
            <Button
              variant="ghost"
              icon={<ArrowLeft size={16} />}
              onClick={() => setStep((value) => value - 1)}
            >
              Retour
            </Button>
          ) : (
            <button className="quiet-link" type="button" onClick={close}>
              Passer la visite
            </button>
          )}
          {step < steps.length - 1 ? (
            <Button onClick={() => setStep((value) => value + 1)}>
              Suivant <ArrowRight size={16} />
            </Button>
          ) : (
            <Button icon={<Check size={16} />} onClick={close}>
              C’est parti
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
