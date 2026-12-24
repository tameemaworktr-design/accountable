import { useState } from "react";
import { useForm } from "react-hook-form";
import { signIn } from "../lib/session";
import { TextField } from "./FormDialog";
import { Button } from "./ui";

/** Shown at every address until someone signs in. The page they asked for then opens. */
export function SignIn() {
  const form = useForm({ defaultValues: { email: "", password: "" } });
  const [problem, setProblem] = useState<string | null>(null);
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async ({ email, password }) => {
    setProblem(null);
    setProblem(await signIn(email.trim(), password));
  });

  return (
    <main className="arrive grid min-h-screen place-items-center p-8">
      <title>Sign in - Accountable</title>
      <div className="w-full max-w-[400px]">
        <p className="mb-5 text-center text-title font-bold tracking-[-0.03em]">Accountable</p>
        <section aria-labelledby="sign-in" className="panel p-7">
          <h1 id="sign-in" className="mb-5 text-[22px] leading-tight font-semibold">
            Sign in
          </h1>
          <form onSubmit={submit} noValidate className="grid gap-4">
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              error={errors.email?.message}
              {...form.register("email", { validate: (email) => email.trim() !== "" || "Enter your email." })}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              error={errors.password?.message}
              {...form.register("password", { required: "Enter your password." })}
            />
            {problem && (
              <p role="alert" className="font-medium text-error">
                {problem}
              </p>
            )}
            <Button look="main" type="submit" disabled={isSubmitting} className="mt-2">
              Sign in
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
}
