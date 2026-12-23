"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requestGuide } from "@/lib/runs";

export type AskState = { error?: string; resetsAt?: number; app?: string };

export async function askForGuide(_: AskState, form: FormData): Promise<AskState> {
  const app = String(form.get("app") ?? "");
  const from = await headers();
  const visitor = from.get("cf-connecting-ip") ?? from.get("x-forwarded-for")?.split(",")[0].trim();
  const result = await requestGuide(app, visitor || undefined);
  if ("error" in result) return { ...result, app };
  redirect("slug" in result ? `/guides/${result.slug}` : `/runs/${result.run}`);
}
