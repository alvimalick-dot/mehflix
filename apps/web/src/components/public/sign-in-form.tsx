"use client";

import { useActionState, useState } from "react";
import { register, requestOtp, signInWithPassword, verifyOtp, type AuthState } from "@/app/actions/auth";
import { Button, ChoiceCard, Field, Input, PhoneInput } from "@/components/ui";
import { OtpInput } from "@/components/ui/otp-input";

/**
 * Sign in or sign up. Mobile number + SMS code by default; email + password as the alternative.
 * Every submit goes to a server action, which calls the API and sets an httpOnly session cookie.
 */
export function SignInForm({ next, initialMode = "login" }: { next?: string; initialMode?: "login" | "signup" }) {
  const [method, setMethod] = useState<"phone" | "email">("phone");
  const [emailMode, setEmailMode] = useState<"login" | "signup">(initialMode);
  const [role, setRole] = useState<"customer" | "vendor">("customer");

  const [otpState, sendCode, sending] = useActionState<AuthState, FormData>(requestOtp, {});
  const [verifyState, verify, verifying] = useActionState<AuthState, FormData>(verifyOtp, {});
  const [loginState, login, loggingIn] = useActionState<AuthState, FormData>(signInWithPassword, {});
  const [signupState, signup, signingUp] = useActionState<AuthState, FormData>(register, {});

  const codeSent = Boolean(otpState.otpSent || verifyState.otpSent);
  // Phone sign-up always creates a customer account in the API, so suppliers sign up with email.
  const supplierNeedsEmail = method === "phone" && role === "vendor";

  const phoneError = otpState.error ?? verifyState.error;
  const emailError = emailMode === "login" ? loginState.error : signupState.error;

  return (
    <form className="flex w-full max-w-151 flex-col">
      {next && <input type="hidden" name="next" value={next} />}

      <div className="flex flex-col sm:max-w-111.75">
        {method === "phone" ? (
          <>
            <Field label="Mobile number" htmlFor="signin-phone" error={phoneError}>
              <PhoneInput
                id="signin-phone"
                name="phone"
                defaultValue=""
                placeholder="300 1234567"
                required
                aria-invalid={phoneError ? true : undefined}
                aria-describedby="signin-phone-message"
              />
            </Field>
            <Button type="submit" formAction={sendCode} loading={sending} className="mt-4 w-full">
              {codeSent ? "Send a new code" : "Send verification code"}
            </Button>
          </>
        ) : (
          <>
            <div role="tablist" aria-label="Email sign-in" className="mb-4 flex gap-2">
              {(["login", "signup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={emailMode === m}
                  onClick={() => setEmailMode(m)}
                  className={
                    "min-h-11 flex-1 border px-4 text-sm font-bold " +
                    (emailMode === m ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink")
                  }
                >
                  {m === "login" ? "Log in" : "Create account"}
                </button>
              ))}
            </div>
            {emailMode === "signup" && (
              <Field label="Your name" htmlFor="signin-name" className="mb-4">
                <Input id="signin-name" name="displayName" autoComplete="name" required minLength={2} />
              </Field>
            )}
            <Field label="Email address" htmlFor="signin-email" error={emailError}>
              <Input
                id="signin-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.pk"
                required
                aria-invalid={emailError ? true : undefined}
                aria-describedby="signin-email-message"
              />
            </Field>
            <Field
              label="Password"
              htmlFor="signin-password"
              className="mt-4"
              hint={emailMode === "signup" ? "At least 8 characters." : undefined}
            >
              <Input
                id="signin-password"
                name="password"
                type="password"
                autoComplete={emailMode === "login" ? "current-password" : "new-password"}
                required
                minLength={emailMode === "signup" ? 8 : 1}
              />
            </Field>
            {emailMode === "signup" && (
              <Field label="Mobile number (optional)" htmlFor="signin-phone-optional" className="mt-4">
                <PhoneInput id="signin-phone-optional" name="phone" defaultValue="" placeholder="300 1234567" />
              </Field>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => setMethod((m) => (m === "phone" ? "email" : "phone"))}
          className="mt-3 min-h-11 self-start text-sm font-bold hover:underline"
        >
          {method === "phone" ? "Use email instead" : "Use mobile number instead"}
        </button>

        {method === "phone" && (
          <>
            <p role="status" className="mt-2 min-h-5 text-sm text-success tnum">
              {codeSent && !phoneError ? (otpState.info ?? "Code sent.") : ""}
            </p>
            <OtpInput className="mt-3" name="code" />
          </>
        )}
      </div>

      <fieldset className="mt-10">
        <legend className="text-lg md:text-xl">How will you use MEHFLIX?</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2" onChange={(e) => setRole((e.target as HTMLInputElement).value as typeof role)}>
          <ChoiceCard
            name="role"
            value="customer"
            title="Planning an event"
            description="Find and book verified vendors."
            defaultChecked
          />
          <ChoiceCard name="role" value="vendor" title="Supplying events" description="List your business for free." />
        </div>
        {supplierNeedsEmail && (
          <p className="mt-3 text-sm text-muted">
            New business accounts are created with email for now.{" "}
            <button
              type="button"
              className="font-bold text-ink underline"
              onClick={() => {
                setMethod("email");
                setEmailMode("signup");
              }}
            >
              Sign up with email
            </button>
            . Already listed? Log in with your mobile number as usual.
          </p>
        )}
      </fieldset>

      {method === "phone" ? (
        <Button type="submit" formAction={verify} loading={verifying} loadingLabel="Checking…" className="mt-6 w-full sm:max-w-111.75">
          Continue
        </Button>
      ) : (
        <Button
          type="submit"
          formAction={emailMode === "login" ? login : signup}
          loading={emailMode === "login" ? loggingIn : signingUp}
          loadingLabel={emailMode === "login" ? "Logging in…" : "Creating account…"}
          className="mt-6 w-full sm:max-w-111.75"
        >
          {emailMode === "login" ? "Log in" : "Create account"}
        </Button>
      )}
    </form>
  );
}
