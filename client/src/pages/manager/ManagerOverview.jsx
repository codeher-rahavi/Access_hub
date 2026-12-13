import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { SkeletonCard } from '../../components/common/SkeletonCard'
import { StatusChip } from '../../components/common/StatusChip'
import { getManagerOverviewData } from '../../routes/services/managerService'

const VIEW_STATES = [
  { id: 'populated', label: 'Populated' },
  { id: 'loading', label: 'Loading' },
  { id: 'error', label: 'Error' },
]

export default function ManagerOverview() {
  const [viewState, setViewState] = useState('populated')
  const [overview, setOverview] = useState(() => getManagerOverviewData())

  useEffect(() => {
    document.title = 'AccessHub — Manager Overview & Analytics'
  }, [])

  const handleRefreshPreview = () => {
    setOverview(getManagerOverviewData())
    setViewState('populated')
  }

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header & Preview Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Manager Overview
            </h1>
            <StatusChip tone="warning" icon="visibility">
              Frontend Preview · Mock Analytics
            </StatusChip>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Institution-wide platform health, moderation queues, and verified student activity (`bitsathy.ac.in`).
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant self-start md:self-auto"
          role="group"
          aria-label="Overview view state"
        >
          <span className="px-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            State:
          </span>
          {VIEW_STATES.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setViewState(opt.id)}
              className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                viewState === opt.id
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {viewState === 'loading' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-gutter-md">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : null}

      {viewState === 'error' ? (
        <AlertBanner
          tone="error"
          icon="cloud_off"
          title="Unable to load platform analytics preview"
          message="Simulated analytics fetch error. No backend manager endpoint is connected yet."
          action={
            <Button variant="danger" size="sm" onClick={handleRefreshPreview}>
              Retry Preview
            </Button>
          }
        />
      ) : null}

      {viewState === 'populated' ? (
        <>
          {/* 6 Overview KPI Cards */}
          <section
            aria-label="Platform metrics"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-gutter-md"
          >
            {overview.kpis.map((kpi) => {
              const targetRoute =
                kpi.label === 'Pending Reports'
                  ? '/manager/resources'
                  : kpi.label === 'Open Disputes'
                    ? '/manager/disputes'
                    : null

              const cardContent = (
                <>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {kpi.label}
                  </span>
                  <div className="flex items-baseline justify-between gap-gutter-sm">
                    <span
                      className={`font-headline text-headline-lg tabular-nums ${kpi.toneClass}`}
                    >
                      {kpi.value}
                    </span>
                    {targetRoute ? (
                      <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                        Open queue →
                      </span>
                    ) : null}
                  </div>
                </>
              )

              return targetRoute ? (
                <Link
                  key={kpi.label}
                  to={targetRoute}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary rounded-lg p-gutter-md flex flex-col gap-gutter-xs transition-colors duration-state-change ease-state-change"
                >
                  {cardContent}
                </Link>
              ) : (
                <div
                  key={kpi.label}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs"
                >
                  {cardContent}
                </div>
              )
            })}
          </section>

          {/* Platform Analytics Charts */}
          <section
            aria-labelledby="platform-analytics-heading"
            className="flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2
                id="platform-analytics-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                Platform Analytics
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Sample campus metrics (local mock dataset)
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
              {/* User Growth & Resource Sharing */}
              <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    User Growth &amp; Shared Resources
                  </h3>
                  <span className="font-mono text-mono-sm text-success dark:text-success-container tabular-nums">
                    +18% this month
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="inline-flex items-center gap-gutter-xs">
                    <span className="w-3 h-3 rounded-sm bg-light-primary dark:bg-dark-primary inline-block" />
                    Active Students
                  </span>
                  <span className="inline-flex items-center gap-gutter-xs">
                    <span className="w-3 h-3 rounded-sm bg-light-secondary dark:bg-dark-secondary inline-block" />
                    Shared Resources
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-gutter-sm sm:gap-gutter-md items-end h-40 pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
                  {overview.growthSeries.map((point) => (
                    <div
                      key={point.month}
                      className="flex flex-col items-center gap-gutter-xs h-full justify-end"
                      title={`${point.month}: ${point.usersCount} students, ${point.resourcesCount} resources`}
                    >
                      <div className="flex items-end gap-gutter-xs h-28">
                        <div
                          className="w-4 sm:w-5 bg-light-primary dark:bg-dark-primary rounded-t"
                          style={{ height: `${point.usersPct}%` }}
                        />
                        <div
                          className="w-4 sm:w-5 bg-light-secondary dark:bg-dark-secondary rounded-t"
                          style={{ height: `${point.resourcesPct}%` }}
                        />
                      </div>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {point.month}
                      </span>
                    </div>
                  ))}
                </div>
              </article>

              {/* Completed vs Overdue & Dispute Trends */}
              <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md">
                <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Transaction &amp; Dispute Health
                </h3>
                <div className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                  {overview.healthTrends.map((trend) => (
                    <div key={trend.label} className="flex flex-col gap-gutter-xs">
                      <div className="flex justify-between font-label text-label-md gap-gutter-sm">
                        <span className="text-light-on-surface dark:text-dark-on-surface">
                          {trend.label}
                        </span>
                        <span
                          className={`font-mono text-mono-sm tabular-nums ${trend.textClass}`}
                        >
                          {trend.valueLabel}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                        <div
                          className={`h-2.5 rounded-full ${trend.barClass}`}
                          style={{ width: `${trend.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </section>

          {/* Recent Moderation Activity & Audit Log */}
          <section
            aria-labelledby="audit-heading"
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2
                id="audit-heading"
                className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface"
              >
                Recent Moderation Activity (Audit Log)
              </h2>
              <Link
                to="/manager/audit-log"
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
              >
                Open full audit log →
              </Link>
            </div>

            <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {overview.recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm"
                >
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    <strong>{item.user}</strong> · {item.action} on{' '}
                    <em>{item.entity}</em>
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {item.id} · {item.timestamp}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  )
}
