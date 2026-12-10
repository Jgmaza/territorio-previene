"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renderiza la respuesta QVAC con Markdown (sin HTML crudo). */
export function MarkdownMessage({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  return (
    <div className={`qvac-md ${className}`.trim()}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
