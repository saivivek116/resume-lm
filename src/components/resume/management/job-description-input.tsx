import { useState } from "react";
import { z } from "zod";
import { cn } from "@/lib/utils";

const sampleJob = z.object({
  title: z.string().trim().min(1),
  organization: z.string().trim().min(1),
  description_text: z.string().trim().min(1),
});

type SampleJob = z.infer<typeof sampleJob>;

interface JobDescriptionInputProps {
  value: string;
  onChange: (value: string) => void;
  isInvalid: boolean;
}

export function JobDescriptionInput({ value, onChange, isInvalid }: JobDescriptionInputProps) {
  const [samples, setSamples] = useState<SampleJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function loadSamples() {
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch("https://api.thejobsapi.com/v1/demo/jobs?limit=10", {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("Sample request failed");

      const { jobs } = await response.json();
      const options = new Map<string, SampleJob>();
      for (const row of jobs) {
        const job = sampleJob.safeParse(row);
        if (job.success) options.set(job.data.title + " — " + job.data.organization, job.data);
      }
      setSamples([...options.values()]);
      setFailed(options.size === 0);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <textarea
        id="job-description"
        placeholder="Paste the job description here..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full min-h-[120px] rounded-md bg-white border-2 border-gray-300 text-base",
          "focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 placeholder:text-gray-400",
          "resize-y p-4 shadow-sm",
          "hover:border-gray-400 transition-colors",
          isInvalid && "border-red-500 shake"
        )}
        required
      />
      {!value && (
        <div className="text-sm text-gray-600">
          {samples.length ? (
            <select
              aria-label="Choose a sample US job"
              className="w-full rounded-md border bg-white p-2"
              defaultValue=""
              onChange={(event) => {
                const job = samples[Number(event.target.value)];
                onChange([job.title, job.organization, job.description_text].join("\n\n"));
              }}
            >
              <option value="" disabled>Choose a sample US job</option>
              {samples.map((job, index) => (
                <option key={index} value={index}>{job.title} — {job.organization}</option>
              ))}
            </select>
          ) : (
            <button type="button" disabled={loading} onClick={loadSamples} className="underline">
              {loading ? "Loading sample jobs…" : "Try with free sample jobs from The Jobs API"}
            </button>
          )}
          {failed && <p role="alert">Could not load samples. Try again or paste a description.</p>}
        </div>
      )}
    </div>
  );
}
