import type { Comment } from "@/types/comment"
import { SectionHeader } from "@/components/modules/motion"

function Stars({ score }: { score: number }) {
  const filled = Math.min(5, Math.max(0, Math.round(score)))
  return (
    <span className="inline-flex text-sm tracking-widest" role="img" aria-label={`${score} out of 5 stars`}>
      <span aria-hidden>{"★".repeat(filled)}<span className="opacity-30">{"★".repeat(5 - filled)}</span></span>
    </span>
  )
}

export default function Reviews({ comments = [] }: { comments?: Comment[] }) {
  const rated = comments.filter((comment) => Number.isFinite(comment.score))
  const featured = rated.filter((comment) => comment.score >= 4).slice(0, 5)
  if (!featured.length) return null
  const average = rated.reduce((total, comment) => total + comment.score, 0) / rated.length

  return (
    <section id="reviews">
      <div className={featured.length === 5 ? "container review-scatter" : "container"}>
        <div>
          <SectionHeader animated={false} script="Kind words" title="What customers say" text="A few words from people who stopped by." className="mb-4" />
          <div className="mb-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center sm:mb-12">
            <strong className="font-display text-2xl text-fg">{average.toFixed(1)}</strong>
            <span className="review-stars"><Stars score={average} /></span>
            <span className="text-sm text-muted">{rated.length} recent {rated.length === 1 ? "review" : "reviews"}</span>
          </div>
        </div>
        <ul className="m-0 flex items-start list-none flex-wrap justify-center gap-5 p-4 sm:gap-7 sm:p-7 lg:p-9">
          {featured.map((comment) => (
            <li key={comment._id} className="review-board-item snow-cap flex w-full max-w-sm sm:w-[calc(50%-0.875rem)] lg:w-[calc((100%-3.5rem)/3)]">
              <figure className="review-note m-0 flex w-full min-w-0 flex-col px-5 pb-7 pt-8">
                <blockquote className="review-note-body m-0 wrap-anywhere text-lg leading-snug">
                  {comment.body}
                </blockquote>
                <figcaption className="mt-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-2 pt-3">
                  <div className="min-w-0">
                    <span className="script block wrap-anywhere text-[1.45rem] leading-none">{comment.username}</span>
                    {comment.createdAt && (
                      <time dateTime={comment.createdAt} className="mt-1.5 block text-xs opacity-80">
                        {new Date(comment.createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
                      </time>
                    )}
                  </div>
                  <span className="review-stars shrink-0"><Stars score={comment.score} /></span>
                </figcaption>
              </figure>
              <span aria-hidden className="review-note-tape" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
