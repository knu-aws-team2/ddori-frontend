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
import {
  disasterVisual,
  field,
  focusRing,
  panel,
  pill,
} from '@/pages/admin/mock-alerts/disaster-meta'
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
    fieldKey: K,
    value: MockAlertFormValues[K],
  ) {
    setForm((prev) => ({ ...prev, [fieldKey]: value }))
    setActivePresetId(null)
    setFieldErrors((prev) => {
      if (!prev[fieldKey]) return prev
      const next = { ...prev }
      delete next[fieldKey]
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
    for (const fieldKey of FORM_FIELD_ORDER) {
      if (!errors[fieldKey]) continue
      if (fieldKey === 'regionName') regionInputRef.current?.focus()
      if (fieldKey === 'disasterType') disasterTypeRef.current?.focus()
      if (fieldKey === 'message') messageRef.current?.focus()
      if (fieldKey === 'serialNumber') {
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
          for (const fieldKey of FORM_FIELD_ORDER) {
            const message = error.fieldErrors[fieldKey]
            if (message) nextErrors[fieldKey] = message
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
  const outlineButton = `flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-border bg-surface px-3.5 text-meta font-medium text-ink transition-colors enabled:hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-hero font-bold tracking-tight text-ink">
          모의 재난문자 발송
        </h1>

        {showHistory ? (
          <div className="flex items-center gap-2.5 rounded-sm border border-border bg-surface px-3.5 py-2 text-meta tabular-nums">
            <span className="font-bold text-ink">
              최근 발송 {historyItems.length}건
            </span>
            {hasPendingConversion ? (
              <>
                <span aria-hidden className="h-3 w-px bg-border" />
                <span className="inline-flex items-center gap-1.5 font-medium text-ink-muted">
                  <span
                    aria-hidden
                    className="size-2 rounded-full bg-accent motion-safe:animate-pulse"
                  />
                  변환 중
                </span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section
          aria-labelledby="mock-alert-form-heading"
          className={`${panel} p-6`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="mock-alert-form-heading"
              className="text-card-title font-bold text-ink"
            >
              발송 내용
            </h2>
          </div>

          <div
            role="group"
            aria-label="빠른 시나리오 선택"
            className="mt-3.5 flex flex-wrap items-center gap-2"
          >
            {MOCK_ALERT_PRESETS.map((preset) => {
              const active = activePresetId === preset.id
              const visual = disasterVisual(preset.values.disasterType)
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyPreset(preset.id)}
                  className={[
                    'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-caption whitespace-nowrap transition-colors',
                    focusRing,
                    active
                      ? 'border-ink bg-ink font-bold text-surface'
                      : 'border-border bg-surface-sunken font-medium text-ink hover:bg-surface-idle',
                  ].join(' ')}
                >
                  <Icon name={visual.icon} size={14} />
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
                    className={`cursor-pointer rounded-sm text-caption font-medium text-info underline underline-offset-4 ${focusRing}`}
                  >
                    지역 목록 다시 불러오기
                  </button>
                ) : null}
              </div>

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
                  fieldErrors.regionName ? `${regionInputId}-error` : undefined
                }
                placeholder="예: 대구광역시 북구, 대구광역시 중구"
                className={`${field.base} h-11 ${fieldErrors.regionName ? field.invalid : field.ok}`}
              />

              {sidoOptions.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                  <select
                    id={sidoId}
                    aria-label="시도 선택"
                    value={selectedSido}
                    onChange={(event) => handleSidoChange(event.target.value)}
                    className="min-w-0 flex-1 cursor-pointer rounded-sm border border-border bg-surface-muted px-3 py-2.75 text-meta leading-5 text-ink transition-colors focus:border-ink focus:bg-surface focus:outline-none"
                  >
                    <option value="">시도 선택</option>
                    {sidoOptions.map((option) => (
                      <option key={option.sido} value={option.sido}>
                        {option.sido}
                      </option>
                    ))}
                  </select>

                  <select
                    id={sigunguId}
                    aria-label="시군구 선택"
                    value={selectedRegion}
                    disabled={!activeSidoOption}
                    onChange={(event) => setSelectedRegion(event.target.value)}
                    className="min-w-0 flex-1 cursor-pointer rounded-sm border border-border bg-surface-muted px-3 py-2.75 text-meta leading-5 text-ink transition-colors focus:border-ink focus:bg-surface focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="">시군구 선택</option>
                    {regionDropdownOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => updateField('regionName', selectedRegion)}
                    disabled={!selectedRegion}
                    className={outlineButton}
                  >
                    적용
                  </button>
                  <button
                    type="button"
                    onClick={handleAppendSelectedRegion}
                    disabled={!selectedRegion}
                    className={outlineButton}
                  >
                    추가
                  </button>
                </div>
              ) : null}

              {fieldErrors.regionName ? (
                <p
                  id={`${regionInputId}-error`}
                  className="text-caption font-medium text-danger-strong"
                >
                  {fieldErrors.regionName}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <fieldset className="flex flex-col">
                <legend className="mb-2 flex min-h-6 items-center text-meta font-bold text-ink">
                  긴급단계
                </legend>
                <div className="grid grid-cols-3 gap-1 rounded-sm bg-surface-sunken p-1">
                  {EMERGENCY_STEPS.map((step) => {
                    const checked = form.emergencyStep === step.value
                    return (
                      <label
                        key={step.value}
                        className={[
                          'flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-2 text-caption transition-colors',
                          'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                          checked
                            ? 'bg-surface font-bold text-ink shadow-thumb'
                            : 'font-medium text-ink-muted hover:text-ink',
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
                          className={`size-2 shrink-0 rounded-full ${stepIndicatorColor(step.value)}`}
                        />
                        {step.label}
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              <div className="flex flex-col gap-2">
                <div className="flex min-h-6 items-center justify-between gap-2">
                  <label
                    htmlFor={disasterTypeId}
                    className="text-meta font-bold text-ink"
                  >
                    재난 종류
                  </label>
                  <span
                    className={
                      cardsAttached
                        ? `${pill} bg-primary-soft text-ink`
                        : `${pill} bg-surface-sunken font-medium text-ink-muted`
                    }
                  >
                    {cardsAttached ? (
                      <>
                        <Icon name="check" size={12} className="text-success" />
                        행동 카드 4장
                      </>
                    ) : (
                      '행동 카드 없음'
                    )}
                  </span>
                </div>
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
                      : undefined
                  }
                  placeholder="예: 지진, 호우, 화재"
                  className={`${field.base} h-11 ${fieldErrors.disasterType ? field.invalid : field.ok}`}
                />
                <datalist id="mock-disaster-type-options">
                  {COMMON_DISASTER_TYPES.map((type) => (
                    <option key={type} value={type} />
                  ))}
                </datalist>
                {fieldErrors.disasterType ? (
                  <p
                    id={`${disasterTypeId}-error`}
                    className="text-caption font-medium text-danger-strong"
                  >
                    {fieldErrors.disasterType}
                  </p>
                ) : null}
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
                placeholder="[시연] 재난문자 원문 입력"
                className={`${field.base} resize-y py-3 leading-relaxed ${fieldErrors.message ? field.invalid : field.ok}`}
              />
              {fieldErrors.message ? (
                <p
                  id={`${messageId}-error`}
                  className="text-caption font-medium text-danger-strong"
                >
                  {fieldErrors.message}
                </p>
              ) : null}
            </div>

            <div className="border-t border-surface-sunken pt-3">
              <button
                type="button"
                aria-expanded={showAdvanced}
                onClick={() => setShowAdvanced((open) => !open)}
                className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left text-meta font-bold text-ink ${focusRing}`}
              >
                <span className="flex items-center gap-2">
                  일련번호
                  <span
                    className={[
                      'text-caption font-medium text-ink-muted',
                      form.serialNumber ? 'font-mono' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {form.serialNumber || '자동 발급'}
                  </span>
                </span>
                <span className="text-caption font-medium text-ink-muted">
                  {showAdvanced ? '접기' : '직접 지정'}
                </span>
              </button>

              {showAdvanced ? (
                <div className="mt-2.5 flex flex-col gap-2">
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
                          : undefined
                      }
                      placeholder="MOCK-demo-1"
                      className={`${field.base} h-11 min-w-0 flex-1 font-mono ${fieldErrors.serialNumber ? field.invalid : field.ok}`}
                    />
                    <button
                      type="button"
                      onClick={() => updateField('serialNumber', 'MOCK-demo-1')}
                      className={outlineButton}
                    >
                      예시
                    </button>
                    {form.serialNumber ? (
                      <button
                        type="button"
                        onClick={() => updateField('serialNumber', '')}
                        aria-label="일련번호 비우기"
                        className={`flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink ${focusRing}`}
                      >
                        <Icon name="close" size={16} />
                      </button>
                    ) : null}
                  </div>
                  {fieldErrors.serialNumber ? (
                    <p
                      id={`${serialId}-error`}
                      className="text-caption font-medium text-danger-strong"
                    >
                      {fieldErrors.serialNumber}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {formError ? (
              <p
                role="alert"
                className="flex items-center gap-2 rounded-sm border border-danger-soft bg-danger-subtle px-3.5 py-2.5 text-meta font-medium text-danger-strong"
              >
                <Icon name="warning" size={16} />
                {formError}
              </p>
            ) : null}

            {lastResult ? (
              <div
                role="status"
                className={[
                  'flex flex-wrap items-center justify-between gap-2 rounded-sm border px-3.5 py-2.5 text-meta',
                  lastResult.created
                    ? 'border-primary bg-primary-soft text-ink'
                    : 'border-accent bg-warning-soft text-ink',
                ].join(' ')}
              >
                <span className="flex items-center gap-2 font-bold">
                  <Icon
                    name={lastResult.created ? 'check' : 'info'}
                    size={16}
                    className={lastResult.created ? 'text-success' : 'text-ink'}
                  />
                  {lastResult.created
                    ? '모의 재난문자를 보냈어요.'
                    : '같은 일련번호의 알림이 이미 있어요.'}
                </span>
                <span className="font-mono text-caption text-ink-muted tabular-nums">
                  #{lastResult.alertId} ({lastResult.serialNumber})
                </span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={sendMutation.isPending}
              className={`flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-ink text-body-sm font-bold text-surface transition-[opacity,transform] active:translate-y-px enabled:hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 ${focusRing}`}
            >
              <Icon name="send" size={16} />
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
          onRefetch={() => void historyQuery.refetch()}
          onPrefillDuplicate={handlePrefillDuplicate}
        />
      </div>
    </div>
  )
}
