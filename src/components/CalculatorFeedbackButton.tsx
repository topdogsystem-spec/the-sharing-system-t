import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ContactForm } from "@/components/ContactForm";

// "Share an Idea" button for the calculator beta. Opens the same Contact/Support
// form used elsewhere, pre-tagged with the "calculator" category so ideas land
// in the admin Support portal under Calculator.
export function CalculatorFeedbackButton() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Lightbulb className="h-4 w-4" />
          Share an Idea
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Share your calculator ideas</DialogTitle>
        </DialogHeader>
        <ContactForm defaultCategory="calculator" />
      </DialogContent>
    </Dialog>
  );
}
