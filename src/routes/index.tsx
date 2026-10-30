import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { Spinner } from "@/components/common";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Inkwell — Become a better writer, one entry at a time" },
      { name: "description", content: "A calm writing journal that coaches you with improved versions, vocabulary and sentence tips." },
      { property: "og:title", content: "Inkwell — Become a better writer" },
      { property: "og:description", content: "A calm writing journal that coaches you with improved versions, vocabulary and sentence tips." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready) navigate({ to: user ? "/dashboard" : "/login", replace: true });
  }, [ready, user, navigate]);
  return <Spinner />;
}
