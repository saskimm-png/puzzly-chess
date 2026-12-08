"use client";

import { use } from "react";
import { ProfileView } from "@/components/profile/ProfileView";

export default function PublicUserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);
  return <ProfileView username={username} />;
}
