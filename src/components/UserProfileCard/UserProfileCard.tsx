'use client';

import { getUserData } from "@/app/actions";
import { useQuery } from "@tanstack/react-query";
import React from "react";

export default function ProfileCard() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => getUserData(),
  });
  const user = !isPending && !isError ? data?.data : null;
  const firstName = user?.firstName?.trim() || "";
  const lastName = user?.lastName?.trim() || "";
  const email = user?.email?.trim() || "";
  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  const initials =
    [firstName, lastName]
      .filter(Boolean)
      .map((name) => name.charAt(0))
      .join("")
      .slice(0, 2)
      .toUpperCase() ||
    email.charAt(0).toUpperCase() ||
    "U";

  return (
    <section className="w-full" aria-busy={isPending}>
      <div className="flex min-w-0 items-center gap-4 border-b border-slate-700 pb-5 pr-10">
        <div
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-yellow-300/20 bg-yellow-400/10 text-xl font-semibold text-yellow-200"
        >
          {initials}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-yellow-300">
            Profile details
          </p>
          <h2 id="profile-dialog-title" className="mt-1 truncate text-xl font-semibold text-white">
            {isPending
              ? "Loading profile…"
              : isError
                ? "Profile unavailable"
                : fullName || "Your profile"}
          </h2>
          <p className="mt-1 text-sm text-slate-400">Personal account information</p>
        </div>
      </div>

      <h3 className="mb-3 mt-5 text-sm font-semibold text-slate-200">Personal information</h3>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-700/80 bg-slate-800/60 p-3.5">
          <dt className="text-xs font-medium text-slate-400">First name</dt>
          <dd className="mt-1 break-words text-sm font-medium text-white">
            {isPending ? "Loading…" : firstName || "Not provided"}
          </dd>
        </div>
        <div className="rounded-xl border border-slate-700/80 bg-slate-800/60 p-3.5">
          <dt className="text-xs font-medium text-slate-400">Last name</dt>
          <dd className="mt-1 break-words text-sm font-medium text-white">
            {isPending ? "Loading…" : lastName || "Not provided"}
          </dd>
        </div>
        <div className="rounded-xl border border-slate-700/80 bg-slate-800/60 p-3.5">
          <dt className="text-xs font-medium text-slate-400">Date of birth</dt>
          <dd className="mt-1 break-words text-sm font-medium text-white">
            {isPending ? "Loading…" : user?.dob || "Not provided"}
          </dd>
        </div>
        <div className="rounded-xl border border-slate-700/80 bg-slate-800/60 p-3.5 sm:col-span-2">
          <dt className="text-xs font-medium text-slate-400">Email address</dt>
          <dd className="mt-1 break-all text-sm font-medium text-white">
            {isPending
              ? "Loading…"
              : email || "Managed by your sign-in account"}
          </dd>
        </div>
      </dl>
      {isError && (
        <p role="alert" className="mt-4 text-sm text-rose-300">
          Could not load your profile details.
        </p>
      )}
    </section>
  );
}

   