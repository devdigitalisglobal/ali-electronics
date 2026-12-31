"use client";
import { Button, Card } from "@/components/ui";

export default function Error({ reset }: { reset: () => void }) {
  return <Card className="space-y-3"><p>Something went wrong while loading this page.</p><Button onClick={reset}>Try again</Button></Card>;
}
