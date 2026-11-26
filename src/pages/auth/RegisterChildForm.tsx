import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  messages,
  signupDoneMessages as m,
} from '@/features/child-link/messages'
import { regionLabel } from '@/features/child-link/regions'
import { useRegionPicker } from '@/features/child-link/use-region-picker'
import {
  useRegisterChild,
  type RegisteredChild,
} from '@/features/child-link/use-register-child'
import { Button } from '@/shared/ui/Button'
import { TextInput } from '@/shared/ui/TextInput'
import { SelectField } from '@/pages/auth/signup-done-parts'

const regionStatusMessage = {
  loading: messages.regionsLoading,
  empty: messages.regionsEmpty,
  error: messages.regionsError,
  offline: messages.regionsOffline,
} as const

/**
 * S-05 첫 단계. 아이 이름과 사는 곳(시도, 시군구)을 받아 아이를 등록한다. 검사와 요청은 useRegisterChild 가 한다.
 * 연결 코드는 아이를 등록해야 나오므로(backend POST /api/guardians/me/children), 시안에는 없지만 이 단계를 둔다.
 * 등록하면 onRegistered 로 아이와 첫 코드를 넘긴다. 코드는 화면 상태로만 든다.
 */
export function RegisterChildForm({
  onRegistered,
}: {
  onRegistered: (child: RegisteredChild) => void
}) {
  const picker = useRegionPicker()
  const { submit, isPending, fieldErrors, formError } = useRegisterChild()
  const [name, setName] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const sidoRef = useRef<HTMLSelectElement>(null)
  const regionRef = useRef<HTMLSelectElement>(null)
  const regionErrorId = useId()
  // 실패할 때마다 늘린다. 다시 그린 뒤 첫 번째로 틀린 칸으로 초점을 옮긴다.
  const [failedAttempts, setFailedAttempts] = useState(0)

  const regionError = fieldErrors.regionName
  const sidoInvalid = Boolean(regionError) && picker.regionErrorField === 'sido'
  const regionInvalid =
    Boolean(regionError) && picker.regionErrorField === 'regionName'

  useEffect(() => {
    if (failedAttempts === 0) return
    if (fieldErrors.name) nameRef.current?.focus()
    else if (fieldErrors.regionName) {
      if (picker.regionErrorField === 'regionName') regionRef.current?.focus()
      else sidoRef.current?.focus()
    }
    // 실패한 직후에 한 번만 옮긴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failedAttempts])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    const child = await submit({
      name,
      sido: picker.sido,
      regionName: picker.regionName,
    })
    if (child) onRegistered(child)
    else setFailedAttempts((n) => n + 1)
  }

  const listReady = picker.status === 'ready'

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="flex flex-col gap-4"
    >
      <TextInput
        ref={nameRef}
        label={m.childNameLabel}
        name="childName"
        placeholder={m.childNamePlaceholder}
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={fieldErrors.name}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-display text-label text-ink">
          {m.regionLegend}
        </legend>
        <div className="flex gap-2">
          <SelectField
            ref={sidoRef}
            label={m.sidoLabel}
            placeholder={m.sidoPlaceholder}
            options={picker.sidoOptions.map((option) => ({
              value: option.sido,
              label: option.sido,
            }))}
            value={picker.sido}
            onChange={(e) => picker.changeSido(e.target.value)}
            disabled={!listReady}
            invalid={sidoInvalid}
            aria-describedby={sidoInvalid ? regionErrorId : undefined}
          />
          {picker.showRegionSelect && (
            <SelectField
              ref={regionRef}
              label={m.regionLabel}
              placeholder={m.regionPlaceholder}
              options={picker.regionOptions.map((region) => ({
                value: region,
                label: regionLabel(picker.sido, region),
              }))}
              value={picker.regionName}
              onChange={(e) => picker.setRegionName(e.target.value)}
              invalid={regionInvalid}
              aria-describedby={regionInvalid ? regionErrorId : undefined}
            />
          )}
        </div>
        {regionError && (
          <p id={regionErrorId} className="text-meta text-danger-strong">
            {regionError}
          </p>
        )}
        {picker.status === 'loading' && (
          <p role="status" className="text-meta text-ink-muted">
            {regionStatusMessage.loading}
          </p>
        )}
        {(picker.status === 'empty' ||
          picker.status === 'error' ||
          picker.status === 'offline') && (
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="text-meta text-ink-muted">
              {regionStatusMessage[picker.status]}
            </p>
            {/* Button 은 부모 폭을 채우므로 글자 폭만큼의 칸에 넣는다. */}
            <div className="shrink-0">
              <Button color="white" size="S" onClick={picker.refetch}>
                {m.regionsRetry}
              </Button>
            </div>
          </div>
        )}
      </fieldset>

      {formError && (
        <p role="alert" className="text-meta text-danger-strong">
          {formError}
        </p>
      )}
      <Button
        type="submit"
        color="pink"
        disabled={isPending}
        aria-busy={isPending || undefined}
      >
        {m.register}
      </Button>
    </form>
  )
}
