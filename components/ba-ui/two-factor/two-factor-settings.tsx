"use client"

import { useAuth, useAuthPlugin, useSession } from "@better-auth-ui/react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { twoFactorPlugin } from "@/lib/two-factor-plugin"
import { cn } from "@/lib/utils"
import { DisableTwoFactorDialog } from "./disable-two-factor-dialog"
import { EnableTwoFactorDialog } from "./enable-two-factor-dialog"
import { NewBackupCodesDialog } from "./new-backup-codes-dialog"
import { RegenerateBackupCodesDialog } from "./regenerate-backup-codes-dialog"

export type TwoFactorSettingsProps = {
  className?: string
}

/**
 * Security-settings card for enrolling in and managing two-factor auth.
 *
 * Reads `user.twoFactorEnabled` from the session — the field the Better Auth
 * two-factor plugin adds — so the card reflects enrollment without an extra
 * request.
 *
 * @param className - Additional CSS classes applied to the card.
 */
export function TwoFactorSettings({ className }: TwoFactorSettingsProps) {
  const { authClient } = useAuth()
  const {
    backupCodes: backupCodesEnabled,
    localization: twoFactorLocalization
  } = useAuthPlugin(twoFactorPlugin)

  const { data: session, isPending } = useSession(authClient)
  const isEnabled = Boolean(
    (session?.user as { twoFactorEnabled?: boolean } | undefined)
      ?.twoFactorEnabled
  )

  const [enableOpen, setEnableOpen] = useState(false)
  const [disableOpen, setDisableOpen] = useState(false)
  const [regenerateOpen, setRegenerateOpen] = useState(false)

  return (
    <div className={cn("flex flex-col", className)}>
      <h2 className="mb-3 truncate text-sm font-semibold">
        {twoFactorLocalization.twoFactor}
      </h2>

      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {isPending ? (
              <Skeleton className="h-4 w-48" />
            ) : (
              <p className="text-sm font-medium leading-tight">
                {isEnabled
                  ? twoFactorLocalization.twoFactorEnabled
                  : twoFactorLocalization.twoFactorDisabled}
              </p>
            )}

            <p className="text-muted-foreground mt-0.5 text-xs">
              {twoFactorLocalization.twoFactorDescription}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {isEnabled && backupCodesEnabled && (
              <Button
                variant="outline"
                onClick={() => setRegenerateOpen(true)}
              >
                {twoFactorLocalization.regenerateBackupCodes}
              </Button>
            )}

            <Button
              variant={isEnabled ? "destructive" : "default"}
              disabled={isPending}
              onClick={() =>
                isEnabled ? setDisableOpen(true) : setEnableOpen(true)
              }
            >
              {isEnabled
                ? twoFactorLocalization.disableTwoFactor
                : twoFactorLocalization.enableTwoFactor}
            </Button>
          </div>
        </CardContent>
      </Card>

      <EnableTwoFactorDialog open={enableOpen} onOpenChange={setEnableOpen} />
      <NewBackupCodesDialog />
      <DisableTwoFactorDialog
        open={disableOpen}
        onOpenChange={setDisableOpen}
      />
      <RegenerateBackupCodesDialog
        open={regenerateOpen}
        onOpenChange={setRegenerateOpen}
      />
    </div>
  )
}
