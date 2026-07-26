"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError } from "@/lib/api-client";
import { useAuth } from "@/providers/auth-provider";
import { Button } from "@/components/ui/button";

const loginSchema = z.object({
  organizationSlug: z
    .string()
    .trim()
    .min(2, "Indiquez l’espace de votre organisation.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Utilisez uniquement des lettres minuscules, chiffres et tirets.",
    ),
  email: z.string().trim().email("Saisissez une adresse e-mail valide."),
  password: z.string().min(10, "Votre mot de passe contient au moins 10 caractères."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      organizationSlug: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await login(values);
      const requestedPath = new URLSearchParams(window.location.search).get("retour");
      const safeReturnPath =
        requestedPath?.startsWith("/espace/") && !requestedPath.startsWith("//")
          ? requestedPath
          : "/espace/tableau-de-bord";
      router.push(safeReturnPath);
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "Nous n’arrivons pas à vous connecter. Réessayez dans un instant.",
      );
    }
  });

  return (
    <form className="login-form" onSubmit={onSubmit} noValidate>
      {serverError && (
        <div className="form-alert" role="alert">
          {serverError}
        </div>
      )}
      <div className="field">
        <label htmlFor="organizationSlug">Espace / organisation</label>
        <div className="field__input-wrap">
          <Building2 size={17} aria-hidden="true" />
          <input
            id="organizationSlug"
            type="text"
            autoComplete="organization"
            placeholder="mon-organisation"
            aria-invalid={Boolean(errors.organizationSlug)}
            aria-describedby={errors.organizationSlug ? "organization-error" : undefined}
            {...register("organizationSlug")}
          />
        </div>
        {errors.organizationSlug && (
          <p className="field__error" id="organization-error">
            {errors.organizationSlug.message}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="email">Adresse e-mail</label>
        <div className="field__input-wrap">
          <Mail size={17} aria-hidden="true" />
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="vous@entreprise.tn"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
        </div>
        {errors.email && (
          <p className="field__error" id="email-error">
            {errors.email.message}
          </p>
        )}
      </div>
      <div className="field">
        <div className="field__label-row">
          <label htmlFor="password">Mot de passe</label>
        </div>
        <div className="field__input-wrap field__input-wrap--password">
          <LockKeyhole size={17} aria-hidden="true" />
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Votre mot de passe"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
          />
          <button
            className="password-toggle"
            type="button"
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        {errors.password && (
          <p className="field__error" id="password-error">
            {errors.password.message}
          </p>
        )}
      </div>
      <Button className="login-submit" type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <LoaderCircle className="spin" size={18} aria-hidden="true" />
            Connexion…
          </>
        ) : (
          "Accéder à mon espace"
        )}
      </Button>
      <p className="login-form__security">
        <LockKeyhole size={13} aria-hidden="true" />
        Vos informations restent privées dans votre espace.
      </p>
    </form>
  );
}
