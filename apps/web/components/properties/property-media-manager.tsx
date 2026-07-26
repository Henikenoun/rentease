"use client";

import {
  ImagePlus,
  Link2,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { FormEvent, useRef, useState } from "react";
import { PropertyMediaVisual } from "@/components/properties/property-media-visual";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { apiRequest } from "@/lib/api-client";
import { propertyImages } from "@/lib/property-media";
import type { ApiMedia } from "@/types/api";

export function PropertyMediaManager({
  propertyId,
  propertyName,
  media,
  onChanged,
}: {
  propertyId: string;
  propertyName: string;
  media?: ApiMedia[] | null;
  onChanged: () => void;
}) {
  const images = propertyImages(media);
  const fileInput = useRef<HTMLInputElement>(null);
  const [externalUrl, setExternalUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [uploadAltText, setUploadAltText] = useState("");
  const [busy, setBusy] = useState<"url" | "file" | string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addExternal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy("url");
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/properties/${propertyId}/media`, {
        method: "POST",
        body: {
          kind: "IMAGE",
          externalUrl: externalUrl.trim(),
          altText: altText.trim() || undefined,
          creditName: "Unsplash",
          creditUrl:
            "https://unsplash.com/?utm_source=rentease&utm_medium=referral",
          sortOrder: 0,
        },
      });
      setExternalUrl("");
      setAltText("");
      setMessage("La photo par URL est maintenant utilisée comme couverture.");
      onChanged();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "La photo n’a pas pu être ajoutée.",
      );
    } finally {
      setBusy(null);
    }
  };

  const uploadFile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) {
      setError("Choisissez d’abord une photo.");
      return;
    }
    setBusy("file");
    setError(null);
    setMessage(null);
    try {
      const body = new FormData();
      body.append("file", file);
      if (uploadAltText.trim()) {
        body.append("altText", uploadAltText.trim());
      }
      await apiRequest(`/properties/${propertyId}/media/upload`, {
        method: "POST",
        body,
      });
      if (fileInput.current) fileInput.current.value = "";
      setUploadAltText("");
      setMessage(
        "La photo a été importée dans le stockage privé et devient la couverture.",
      );
      onChanged();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "L’import de la photo a échoué.",
      );
    } finally {
      setBusy(null);
    }
  };

  const remove = async (item: ApiMedia) => {
    if (
      !window.confirm(
        "Retirer cette photo du logement ? Cette action ne peut pas être annulée.",
      )
    ) {
      return;
    }
    setBusy(item.id);
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/properties/${propertyId}/media/${item.id}`, {
        method: "DELETE",
      });
      setMessage("La photo a été retirée.");
      onChanged();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "La photo n’a pas pu être retirée.",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel className="property-media-manager">
      <div className="panel-heading">
        <div>
          <span>Présentation du bien</span>
          <h2>Photos du logement</h2>
        </div>
        <ImagePlus className="panel-heading__icon" size={20} />
      </div>

      <div className="property-media-manager__forms">
        <form onSubmit={addExternal}>
          <div className="property-media-manager__form-heading">
            <Link2 size={18} />
            <div>
              <strong>Utiliser une URL maintenant</strong>
              <small>Lien HTTPS provenant d’Unsplash.</small>
            </div>
          </div>
          <label>
            URL de la photo
            <input
              onChange={(event) => setExternalUrl(event.target.value)}
              placeholder="https://images.unsplash.com/…"
              required
              type="url"
              value={externalUrl}
            />
          </label>
          <label>
            Description accessible
            <input
              maxLength={255}
              onChange={(event) => setAltText(event.target.value)}
              placeholder={`Vue intérieure de ${propertyName}`}
              value={altText}
            />
          </label>
          <Button
            disabled={busy !== null}
            icon={<Link2 size={16} />}
            type="submit"
            variant="secondary"
          >
            {busy === "url" ? "Ajout…" : "Ajouter le lien"}
          </Button>
        </form>

        <form onSubmit={uploadFile}>
          <div className="property-media-manager__form-heading">
            <ShieldCheck size={18} />
            <div>
              <strong>Importer dans le coffre privé</strong>
              <small>JPEG, PNG, WebP ou AVIF · 10 Mo maximum.</small>
            </div>
          </div>
          <label>
            Fichier image
            <input
              accept="image/jpeg,image/png,image/webp,image/avif"
              ref={fileInput}
              required
              type="file"
            />
          </label>
          <label>
            Description accessible
            <input
              maxLength={255}
              onChange={(event) => setUploadAltText(event.target.value)}
              placeholder={`Vue intérieure de ${propertyName}`}
              value={uploadAltText}
            />
          </label>
          <Button disabled={busy !== null} icon={<Upload size={16} />} type="submit">
            {busy === "file" ? "Import…" : "Importer la photo"}
          </Button>
        </form>
      </div>

      {(message || error) && (
        <p
          className={
            error
              ? "property-media-manager__feedback property-media-manager__feedback--error"
              : "property-media-manager__feedback"
          }
          role="status"
        >
          {error ?? message}
        </p>
      )}

      {images.length > 0 && (
        <div className="property-media-manager__list">
          {images.map((item, index) => (
            <article key={item.id}>
              <PropertyMediaVisual
                compact
                media={item}
                name={propertyName}
              />
              <div>
                <strong>
                  {index === 0 ? "Couverture" : `Photo ${index + 1}`}
                </strong>
                <small>
                  {item.source === "MINIO"
                    ? "Stockage privé"
                    : "Lien externe temporaire"}
                </small>
              </div>
              <Button
                aria-label={`Retirer ${index === 0 ? "la couverture" : `la photo ${index + 1}`}`}
                disabled={busy !== null}
                icon={<Trash2 size={15} />}
                onClick={() => void remove(item)}
                size="sm"
                variant="danger"
              >
                Retirer
              </Button>
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}
