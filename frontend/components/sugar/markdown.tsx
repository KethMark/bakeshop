"use client"

import { memo, isValidElement, useState, type ReactNode } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { IconCheck, IconCopy } from "@tabler/icons-react"

import { cn } from "@/lib/utils"

function getText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(getText).join("")
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return getText(node.props.children)
  }
  return ""
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false)

  const codeEl = isValidElement<{ className?: string; children?: ReactNode }>(
    children
  )
    ? children
    : null
  const language = /language-([\w-]+)/.exec(codeEl?.props.className ?? "")?.[1]
  const text = getText(children).replace(/\n$/, "")

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable — ignore
    }
  }

  return (
    <div className="not-prose my-3 overflow-hidden rounded-lg border bg-muted/40">
      <div className="flex items-center justify-between border-b bg-muted/60 px-3 py-1.5 text-xs text-muted-foreground">
        <span className="font-mono">{language ?? "text"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-background hover:text-foreground"
          aria-label="Copy code"
        >
          {copied ? (
            <IconCheck className="size-3.5" />
          ) : (
            <IconCopy className="size-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-sm leading-relaxed">
        <code className="font-mono">{text}</code>
      </pre>
    </div>
  )
}

// Whether an address is a page of our own shop, not another website or the API
function isShopPage(href: string) {
  try {
    const { origin, pathname } = new URL(href, window.location.origin)
    return origin === window.location.origin && !pathname.startsWith("/api/")
  } catch {
    return false
  }
}

// A customer's message could trick Sugar into writing a link to another
// website, so only our own pages can be tapped. Any other address is plain
// text and shown in full, because the link's text could say something else.
function SugarLink({
  href,
  className,
  children,
}: {
  href?: string
  className?: string
  children?: ReactNode
}) {
  if (href && isShopPage(href)) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "font-medium text-primary underline underline-offset-4 hover:opacity-80",
          className
        )}
      >
        {children}
      </a>
    )
  }

  const text = getText(children)
  // Written as just the address, like "www.example.com" or an email
  const isAddress =
    !href || [text, `http://${text}`, `mailto:${text}`].includes(href)
  return isAddress ? <>{children}</> : <>{children} ({href})</>
}

const components: Components = {
  h1: ({ className, ...props }) => (
    <h1
      className={cn("mt-5 mb-2 text-xl font-semibold tracking-tight", className)}
      {...props}
    />
  ),
  h2: ({ className, ...props }) => (
    <h2
      className={cn("mt-5 mb-2 text-lg font-semibold tracking-tight", className)}
      {...props}
    />
  ),
  h3: ({ className, ...props }) => (
    <h3 className={cn("mt-4 mb-1.5 text-base font-semibold", className)} {...props} />
  ),
  h4: ({ className, ...props }) => (
    <h4 className={cn("mt-3 mb-1 text-sm font-semibold", className)} {...props} />
  ),
  p: ({ className, ...props }) => (
    <p className={cn("leading-relaxed not-first:mt-3", className)} {...props} />
  ),
  a: ({ href, className, children }) => (
    <SugarLink href={href} className={className}>
      {children}
    </SugarLink>
  ),
  ul: ({ className, ...props }) => (
    <ul className={cn("my-3 list-disc space-y-1 pl-6", className)} {...props} />
  ),
  ol: ({ className, ...props }) => (
    <ol className={cn("my-3 list-decimal space-y-1 pl-6", className)} {...props} />
  ),
  li: ({ className, ...props }) => (
    <li className={cn("leading-relaxed marker:text-muted-foreground", className)} {...props} />
  ),
  blockquote: ({ className, ...props }) => (
    <blockquote
      className={cn(
        "my-3 border-l-2 pl-4 italic text-muted-foreground",
        className
      )}
      {...props}
    />
  ),
  hr: (props) => <hr className="my-4 border-border" {...props} />,
  table: ({ className, ...props }) => (
    <div className="my-3 w-full overflow-x-auto rounded-lg border">
      <table className={cn("w-full text-sm", className)} {...props} />
    </div>
  ),
  thead: ({ className, ...props }) => (
    <thead className={cn("bg-muted/60", className)} {...props} />
  ),
  tr: ({ className, ...props }) => (
    <tr className={cn("border-b last:border-0", className)} {...props} />
  ),
  th: ({ className, ...props }) => (
    <th
      className={cn("px-3 py-2 text-left font-medium", className)}
      {...props}
    />
  ),
  td: ({ className, ...props }) => (
    <td className={cn("px-3 py-2 align-top", className)} {...props} />
  ),
  // Fenced blocks go through <pre>; inline code is styled here.
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ className, children, ...props }) => (
    <code
      className={cn(
        "rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]",
        className
      )}
      {...props}
    >
      {children}
    </code>
  ),
}

type MarkdownProps = {
  children: string
  className?: string
}

function MarkdownImpl({ children, className }: MarkdownProps) {
  return (
    <div className={cn("min-w-0 wrap-break-word text-sm", className)}>
      {/* No images: a customer's message could trick Sugar into adding one
          whose address carries other customers' details to another site.
          Product photos are shown in cards instead. */}
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={["img"]}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}

export const Markdown = memo(
  MarkdownImpl,
  (prev, next) =>
    prev.children === next.children && prev.className === next.className
)