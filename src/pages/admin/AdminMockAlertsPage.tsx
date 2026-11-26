import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import type {
  MockDisasterMessageItem,
  MockDisasterMessageResponse,
  MockEmergencyStep,
} from '@/entities/admin/api'
import { useRegions } from '@/entities/region/api'
import {
  useAdminMockAlerts,
  useSendMockAlert,
} from '@/features/admin-mock-alerts/api'
import {
  COMMON_DISASTER_TYPES,
  DEFAULT_MOCK_ALERT_FORM,
  EMERGENCY_STEPS,
  MOCK_ALERT_PRESETS,
  appendRegion,
  hasActionCards,
  toMockAlertRequest,
  validateMockAlertForm,
  type MockAlertField,
  type MockAlertFieldErrors,
  type MockAlertFormValues,
} from '@/features/admin-mock-alerts/presets'
import { regionLabel, toSidoOptions } from '@/features/child-link/regions'
import { MockAlertHistoryPanel } from '@/pages/admin/mock-alerts/MockAlertHistoryPanel'
import { isApiError } from '@/shared/api/api-error'
import { useOnlineStatus } from '@/shared/lib/use-online-status'
import { Icon } from '@/shared/ui/Icon'

const FORM_FIELD_ORDER: readonly MockAlertField[] = [
  'regionName',
  'emergencyStep',
  'disasterType',
  'message',
  'serialNumber',
]

function stepIndicatorColor(step: MockEmergencyStep): string {
  if (step === '위급재난') return 'bg-danger'
  if (step === '긴급재난') return 'bg-accent'
  return 'bg-info'
}

/** 관리자 모의 재난문자 발송 화면(/admin/mock-alerts). */
export function AdminMockAlertsPage() {
  const online = useOnlineStatus()
  const historyQuery = useAdminMockAlerts()
  const regionsQuery = useRegions()
  const sendMutation = useSendMockAlert()

  const [form, setForm] = useState<MockAlertFormValues>(DEFAULT_MOCK_ALERT_FORM)
  const [activePresetId, setActivePresetId] = useState<string | null>(
    MOCK_ALERT_PRESETS[0].id,
  )
  const [fieldErrors, setFieldErrors] = useState<MockAlertFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [lastResult, setLastResult] =
    useState<MockDisasterMessageResponse | null>(null)
  const [showAdvanced, setShowAdvanced] = useState(false)

  // 지역 선택 드롭다운 상태
  const [selectedSido, setSelectedSido] = useState('')
  const [selectedRegion, setSelectedRegion] = useState('')

  const regionInputRef = useRef<HTMLInputElement>(null)
  const disasterTypeRef = useRef<HTMLInputElement>(null)
  const messageRef = useRef<HTMLTextAreaElement>(null)
  const serialRef = useRef<HTMLInputElement>(null)

  const sidoId = useId()
  const sigunguId = useId()
  const regionInputId = useId()
  const disasterTypeId = useId()
  const messageId = useId()
  const serialId = useId()

  const sidoOptions = useMemo(
    () => toSidoOptions(regionsQuery.data ?? []),
    [regionsQuery.data],
  )
  const activeSidoOption = sidoOptions.find((opt) => opt.sido === selectedSido)
  const regionDropdownOptions = useMemo(() => {
    if (!activeSidoOption) return []
    if (activeSidoOption.onlyRegion) {
      return [
        {
          value: activeSidoOption.onlyRegion,
          label: activeSidoOption.onlyRegion,
        },
      ]
    }
    return [
      {
        value: `${activeSidoOption.sido} 전체`,
        label: `${activeSidoOption.sido} 전체`,
      },
      ...activeSidoOption.regions.map((region) => ({
        value: region,
        label: regionLabel(activeSidoOption.sido, region),
      })),
    ]
  }, [activeSidoOption])

  const historyApiError = isApiError(historyQuery.error)
    ? historyQuery.error
    : null
  const historyOffline =
    !online || historyQuery.isPaused || historyApiError?.kind === 'network'
  const showHistory =
    historyQuery.data !== undefined &&
    (!historyQuery.isError ||
      historyOffline ||
      (historyApiError?.status ?? 0) >= 500)
  const historyItems = historyQuery.data ?? []
  const hasPendingConversion = historyItems.some(
    (item) => item.conversionStatus === 'PENDING',
  )

  function updateField<K extends MockAlertField>(
    field: K,
    value: MockAlertFormValues[K],
  ) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setActivePresetId(null)
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function applyPreset(presetId: string) {
    const preset = MOCK_ALERT_PRESETS.find((item) => item.id === presetId)
    if (!preset) return
    setForm(preset.values)
    setActivePresetId(preset.id)
    setFieldErrors({})
    setFormError(null)
  }

  function handleSidoChange(nextSido: string) {
    setSelectedSido(nextSido)
    const option = sidoOptions.find((item) => item.sido === nextSido)
    if (!option) {
      setSelectedRegion('')
      return
    }
    const defaultVal = option.onlyRegion ?? `${option.sido} 전체`
    setSelectedRegion(defaultVal)
  }

  function handleAppendSelectedRegion() {
    if (!selectedRegion) return
    updateField('regionName', appendRegion(form.regionName, selectedRegion))
  }

  function handlePrefillDuplicate(item: MockDisasterMessageItem) {
    const step =
      item.emergencyStep === '위급재난' ||
      item.emergencyStep === '긴급재난' ||
      item.emergencyStep === '안전안내'
        ? item.emergencyStep
        : '긴급재난'
    setForm({
      regionName: item.regionName ?? '',
      emergencyStep: step,
      disasterType: item.disasterType ?? '',
      message: item.originalMessage ?? '',
      serialNumber: item.serialNumber ?? '',
    })
    setActivePresetId(null)
    setShowAdvanced(true)
    setFieldErrors({})
    setFormError(null)
    serialRef.current?.focus()
  }

  function focusFirstError(errors: MockAlertFieldErrors) {
    for (const field of FORM_FIELD_ORDER) {
      if (!errors[field]) continue
      if (field === 'regionName') regionInputRef.current?.focus()
      if (field === 'disasterType') disasterTypeRef.current?.focus()
      if (field === 'message') messageRef.current?.focus()
      if (field === 'serialNumber') {
        setShowAdvanced(true)
        serialRef.current?.focus()
      }
      break
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setLastResult(null)

    const clientErrors = validateMockAlertForm(form)
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      focusFirstError(clientErrors)
      return
    }

    try {
      const result = await sendMutation.mutateAsync(toMockAlertRequest(form))
      setFieldErrors({})
      setLastResult(result)
    } catch (error) {
      if (isApiError(error)) {
        if (error.code === 'INVALID_INPUT') {
          const nextErrors: MockAlertFieldErrors = {}
          for (const field of FORM_FIELD_ORDER) {
            const message = error.fieldErrors[field]
            if (message) nextErrors[field] = message
          }
          setFieldErrors(nextErrors)
          focusFirstError(nextErrors)
          if (Object.keys(nextErrors).length === 0) {
            setFormError('입력값을 확인해 주세요.')
          }
          return
        }
        if (error.kind === 'network') {
          setFormError('인터넷 연결을 확인한 뒤 다시 보내 주세요.')
          return
        }
        setFormError(
          '모의 재난문자를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.',
        )
        return
      }
      setFormError(
        '모의 재난문자를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.',
      )
    }
  }

  const cardsAttached = hasActionCards(form.disasterType)

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-hero font-bold tracking-tight text-ink">
            모의 재난문자 발송
          </h1>
          <p className="mt-1.5 text-body-sm text-ink-muted">
            실제 재난문자 수신 흐름으로 아이와 보호자 화면에 알림을 바로 보낼 수
            있어요.
          </p>
        </div>

        {showHistory ? (
          <div className="flex items-center gap-2.5 rounded-sm border border-border bg-surface px-3.5 py-2 text-meta tabular-nums">
            <span className="font-bold text-ink">
              최근 모의 알림 {historyItems.length}건
            </span>
            {hasPendingConversion ? (
              <>
                <span aria-hidden className="h-3 w-px bg-border" />
                <span className="font-medium text-ink-muted">
                  쉬운 말 변환 중
                </span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section
          aria-labelledby="mock-alert-form-heading"
          className="rounded-card border border-border bg-surface p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="mock-alert-form-heading"
              className="text-card-title font-bold text-ink"
            >
              발송 내용 작성
            </h2>
            <span className="text-caption text-ink-muted">
              시나리오를 고르면 아래 칸이 자동으로 채워져요
            </span>
          </div>

          <div
            role="group"
            aria-label="빠른 시나리오 선택"
            className="mt-3.5 flex flex-wrap gap-2"
          >
            {MOCK_ALERT_PRESETS.map((preset) => {
              const active = activePresetId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyPreset(preset.id)}
                  className={[
                    'flex min-h-11 cursor-pointer items-center rounded-full px-3.5 text-meta font-bold transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                    active
                      ? 'bg-ink text-surface'
                      : 'bg-surface-muted text-ink hover:bg-surface-sunken',
                  ].join(' ')}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <hr className="my-5 border-surface-sunken" />

          <form
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
            className="flex flex-col gap-5"
          >
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor={regionInputId}
                  className="text-meta font-bold text-ink"
                >
                  수신 지역
                </label>
                {regionsQuery.isError ? (
                  <button
                    type="button"
                    onClick={() => void regionsQuery.refetch()}
                    className="cursor-pointer text-caption font-medium text-info underline underline-offset-4"
                  >
                    지역 목록 다시 불러오기
                  </button>
                ) : null}
              </div>

              {sidoOptions.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="relative flex items-center">
                    <select
                      id={sidoId}
                      aria-label="시도 선택"
                      value={selectedSido}
                      onChange={(event) => handleSidoChange(event.target.value)}
                      className="h-11 w-full cursor-pointer appearance-none rounded-sm border border-border bg-surface-muted py-0 pr-9 pl-3.5 text-body-sm leading-[42px] text-ink transition-colors focus:border-ink focus:bg-surface focus:outline-none"
                    >
                      <option value="">시도에서 고르기</option>
                      {sidoOptions.map((option) => (
                        <option key={option.sido} value={option.sido}>
                          {option.sido}
                        </option>
                      ))}
                    </select>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted"
                    >
                      <path
                        d="M4 6l4 4 4-4"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  <div className="relative flex items-center">
                    <select
                      id={sigunguId}
                      aria-label="시군구 선택"
                      value={selectedRegion}
                      disabled={!activeSidoOption}
                      onChange={(event) =>
                        setSelectedRegion(event.target.value)
                      }
                      className="h-11 w-full cursor-pointer appearance-none rounded-sm border border-border bg-surface-muted py-0 pr-9 pl-3.5 text-body-sm leading-[42px] text-ink transition-colors focus:border-ink focus:bg-surface focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">시군구 선택</option>
                      {regionDropdownOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      className={[
                        'pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted',
                        !activeSidoOption ? 'opacity-50' : '',
                      ].join(' ')}
                    >
                      <path
                        d="M4 6l4 4 4-4"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  <button
                    type="button"
                    onClick={() => updateField('regionName', selectedRegion)}
                    disabled={!selectedRegion}
                    className="flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-border bg-surface px-3.5 text-meta font-bold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    선택한 지역으로 변경
                  </button>
                  <button
                    type="button"
                    onClick={handleAppendSelectedRegion}
                    disabled={!selectedRegion}
                    className="flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-border bg-surface px-3.5 text-meta font-bold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    쉼표로 추가
                  </button>
                </div>
              ) : null}

              <input
                ref={regionInputRef}
                id={regionInputId}
                name="regionName"
                type="text"
                value={form.regionName}
                onChange={(event) =>
                  updateField('regionName', event.target.value)
                }
                aria-invalid={fieldErrors.regionName ? true : undefined}
                aria-describedby={
                  fieldErrors.regionName
                    ? `${regionInputId}-error`
                    : `${regionInputId}-hint`
                }
                placeholder="예: 대구광역시 북구"
                className={[
                  'h-12 w-full rounded-sm border bg-surface-muted px-4 text-body text-ink transition-colors',
                  'placeholder:text-ink-subtle focus:bg-surface focus:outline-none',
                  fieldErrors.regionName
                    ? 'border-danger focus:border-danger'
                    : 'border-border focus:border-ink',
                ].join(' ')}
              />
              {fieldErrors.regionName ? (
                <p
                  id={`${regionInputId}-error`}
                  className="text-meta text-danger-strong"
                >
                  {fieldErrors.regionName}
                </p>
              ) : (
                <p
                  id={`${regionInputId}-hint`}
                  className="text-caption text-ink-muted"
                >
                  쉼표로 여러 지역을 적을 수 있어요. 시도 전체는 대구광역시
                  전체처럼 시도를 붙여 주세요.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <fieldset className="flex flex-col gap-2">
                <legend className="text-meta font-bold text-ink">
                  긴급단계
                </legend>
                <div className="grid grid-cols-3 gap-1 rounded-sm bg-surface-sunken p-1">
                  {EMERGENCY_STEPS.map((step) => {
                    const checked = form.emergencyStep === step.value
                    return (
                      <label
                        key={step.value}
                        className={[
                          'flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2 text-meta font-bold transition-colors',
                          'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                          checked
                            ? 'bg-surface text-ink shadow-thumb'
                            : 'text-ink-muted hover:text-ink',
                        ].join(' ')}
                      >
                        <input
                          type="radio"
                          name="emergencyStep"
                          value={step.value}
                          checked={checked}
                          onChange={() =>
                            updateField('emergencyStep', step.value)
                          }
                          className="sr-only"
                        />
                        <span
                          aria-hidden
                          className={`size-2 rounded-full ${stepIndicatorColor(step.value)}`}
                        />
                        {step.label}
                      </label>
                    )
                  })}
                </div>
                <p className="text-caption text-ink-muted">
                  {
                    EMERGENCY_STEPS.find(
                      (item) => item.value === form.emergencyStep,
                    )?.description
                  }
                </p>
              </fieldset>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor={disasterTypeId}
                  className="text-meta font-bold text-ink"
                >
                  재난 종류
                </label>
                <input
                  ref={disasterTypeRef}
                  id={disasterTypeId}
                  name="disasterType"
                  type="text"
                  list="mock-disaster-type-options"
                  maxLength={30}
                  value={form.disasterType}
                  onChange={(event) =>
                    updateField('disasterType', event.target.value)
                  }
                  aria-invalid={fieldErrors.disasterType ? true : undefined}
                  aria-describedby={
                    fieldErrors.disasterType
                      ? `${disasterTypeId}-error`
                      : `${disasterTypeId}-hint`
                  }
                  placeholder="예: 지진, 호우, 화재"
                  className={[
                    'h-12 w-full rounded-sm border bg-surface-muted px-4 text-body text-ink transition-colors',
                    'placeholder:text-ink-subtle focus:bg-surface focus:outline-none',
                    fieldErrors.disasterType
                      ? 'border-danger focus:border-danger'
                      : 'border-border focus:border-ink',
                  ].join(' ')}
                />
                <datalist id="mock-disaster-type-options">
                  {COMMON_DISASTER_TYPES.map((type) => (
                    <option key={type} value={type} />
                  ))}
                </datalist>
                {fieldErrors.disasterType ? (
                  <p
                    id={`${disasterTypeId}-error`}
                    className="text-meta text-danger-strong"
                  >
                    {fieldErrors.disasterType}
                  </p>
                ) : (
                  <p
                    id={`${disasterTypeId}-hint`}
                    className="text-caption text-ink-muted"
                  >
                    {cardsAttached
                      ? '아이 화면에 따라 하기 행동 카드 4장이 함께 보여요.'
                      : '행동 카드 묶음이 없어 쉬운 말 안내만 보여요.'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor={messageId}
                  className="text-meta font-bold text-ink"
                >
                  재난문자 원문
                </label>
                <span className="text-caption text-ink-muted tabular-nums">
                  {form.message.length}자
                </span>
              </div>
              <textarea
                ref={messageRef}
                id={messageId}
                name="message"
                rows={4}
                value={form.message}
                onChange={(event) => updateField('message', event.target.value)}
                aria-invalid={fieldErrors.message ? true : undefined}
                aria-describedby={
                  fieldErrors.message ? `${messageId}-error` : undefined
                }
                placeholder="[시연] 재난문자 원문을 입력해 주세요"
                className={[
                  'w-full resize-y rounded-sm border bg-surface-muted px-4 py-3 text-body text-ink transition-colors',
                  'placeholder:text-ink-subtle focus:bg-surface focus:outline-none',
                  fieldErrors.message
                    ? 'border-danger focus:border-danger'
                    : 'border-border focus:border-ink',
                ].join(' ')}
              />
              {fieldErrors.message ? (
                <p
                  id={`${messageId}-error`}
                  className="text-meta text-danger-strong"
                >
                  {fieldErrors.message}
                </p>
              ) : null}
            </div>

            <div className="rounded-sm bg-surface-muted px-4 py-3">
              <button
                type="button"
                aria-expanded={showAdvanced}
                onClick={() => setShowAdvanced((open) => !open)}
                className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 text-left text-meta font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <span>일련번호 지정 (중복 제거 확인용)</span>
                <span className="text-caption font-medium text-ink-muted">
                  {showAdvanced
                    ? '접기'
                    : form.serialNumber
                      ? form.serialNumber
                      : '자동 발급'}
                </span>
              </button>

              {showAdvanced ? (
                <div className="mt-3 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={serialId} className="sr-only">
                      일련번호
                    </label>
                    <input
                      ref={serialRef}
                      id={serialId}
                      name="serialNumber"
                      type="text"
                      maxLength={50}
                      value={form.serialNumber}
                      onChange={(event) =>
                        updateField('serialNumber', event.target.value)
                      }
                      aria-invalid={fieldErrors.serialNumber ? true : undefined}
                      aria-describedby={
                        fieldErrors.serialNumber
                          ? `${serialId}-error`
                          : `${serialId}-hint`
                      }
                      placeholder="MOCK-demo-1"
                      className={[
                        'h-11 min-w-0 flex-1 rounded-sm border bg-surface px-3.5 font-mono text-body-sm text-ink transition-colors',
                        'placeholder:text-ink-subtle focus:outline-none',
                        fieldErrors.serialNumber
                          ? 'border-danger focus:border-danger'
                          : 'border-border focus:border-ink',
                      ].join(' ')}
                    />
                    <button
                      type="button"
                      onClick={() => updateField('serialNumber', 'MOCK-demo-1')}
                      className="flex h-11 shrink-0 cursor-pointer items-center rounded-sm border border-border bg-surface px-3 text-caption font-bold text-ink hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      예시 넣기
                    </button>
                    {form.serialNumber ? (
                      <button
                        type="button"
                        onClick={() => updateField('serialNumber', '')}
                        className="flex h-11 shrink-0 cursor-pointer items-center rounded-sm px-2.5 text-caption font-medium text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      >
                        비우기
                      </button>
                    ) : null}
                  </div>
                  {fieldErrors.serialNumber ? (
                    <p
                      id={`${serialId}-error`}
                      className="text-meta text-danger-strong"
                    >
                      {fieldErrors.serialNumber}
                    </p>
                  ) : (
                    <p
                      id={`${serialId}-hint`}
                      className="text-caption text-ink-muted"
                    >
                      비워 두면 매번 새 알림으로 생성돼요. 같은 MOCK- 번호로
                      다시 보내면 중복 생성되지 않아요.
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            {formError ? (
              <p
                role="alert"
                className="rounded-sm bg-danger-subtle px-4 py-3 text-meta font-medium text-danger-strong"
              >
                {formError}
              </p>
            ) : null}

            {lastResult ? (
              <div
                role="status"
                className={[
                  'rounded-sm px-4 py-3 text-meta',
                  lastResult.created
                    ? 'bg-primary-soft text-ink'
                    : 'bg-warning-soft text-ink',
                ].join(' ')}
              >
                <p className="font-bold">
                  {lastResult.created
                    ? '새 모의 재난문자를 보냈어요.'
                    : '같은 일련번호의 알림이 이미 있어 새로 만들지 않았어요.'}
                </p>
                <p className="mt-1 font-mono text-caption text-ink-muted tabular-nums">
                  알림 #{lastResult.alertId} ({lastResult.serialNumber})
                </p>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={sendMutation.isPending}
              className="flex h-12.5 w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-ink text-body font-bold text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="send" size={18} />
              {sendMutation.isPending ? '보내는 중...' : '모의 재난문자 보내기'}
            </button>
          </form>
        </section>

        <MockAlertHistoryPanel
          items={historyItems}
          showList={showHistory}
          isPending={historyQuery.isPending && !historyQuery.isPaused}
          isFetching={historyQuery.isFetching}
          isError={historyQuery.isError || historyQuery.isPaused}
          offline={historyOffline}
          hasPendingConversion={hasPendingConversion}
          onRefetch={() => void historyQuery.refetch()}
          onPrefillDuplicate={handlePrefillDuplicate}
        />
      </div>
    </div>
  )
}
