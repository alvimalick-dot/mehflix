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

  const [otpState, sendCode, sending] = useActionState<AuthState, FormData>(requestOtp, {});
  const [verifyState, verify, verifying] = useActionState<AuthState, FormData>(verifyOtp, {});
  const [loginState, login, loggingIn] = useActionState<AuthState, FormData>(signInWithPassword, {});
  const [signupState, signup, signingUp] = useActionState<AuthState, FormData>(register, {});

  const codeSent = Boolean(otpState.otpSent || verifyState.otpSent);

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

      {method === "email" && emailMode === "signup" ? (
        // Only a new account needs to choose: logging in already knows who you are.
        <fieldset className="mt-10">
          <legend className="text-lg md:text-xl">How will you use MEHFLIX?</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <ChoiceCard name="role" value="customer" title="Planning an event" description="Pick vendors and let our team book them." defaultChecked />
            <ChoiceCard name="role" value="vendor" title="Supplying events" description="List your business for free." />
          </div>
        </fieldset>
      ) : (
        <p className="mt-8 text-sm text-muted">
          Run an event business?{" "}
          <button
            type="button"
            className="min-h-11 font-bold text-ink underline"
            onClick={() => {
              setMethod("email");
              setEmailMode("signup");
            }}
          >
            List it with an email account
          </button>
        </p>
      )}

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
