import { useState } from "react";
import { Button } from "@/components/ui/button";
import { refuseOpenAIMeasurement } from "@/lib/openai-measurement";

export function OpenAIMeasurementOptOut() {
  const [disabled, setDisabled] = useState(false);
  return <div className="mt-4">
    <Button variant="outline" disabled={disabled} onClick={() => { refuseOpenAIMeasurement(); setDisabled(true); }}>
      {disabled ? "Ad measurement disabled" : "Disable ad measurement"}
    </Button>
    {disabled && <p role="status" className="mt-2 text-sm text-muted-foreground">Your choice applies to this browser, including other open tabs.</p>}
  </div>;
}