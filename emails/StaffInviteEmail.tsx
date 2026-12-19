// emails/StaffInviteEmail.tsx
// Pozvánka nového zaměstnance k nástupu (modul Zaměstnanci F1, TRD §8).
// Paleta a struktura jako emails/GuardianInviteEmail.tsx. Bez osobních údajů
// kromě oslovení jménem.

import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import * as React from 'react'

interface StaffInviteEmailProps {
  jmeno: string
  inviteUrl: string
  platiDo: string // „2. 1. 2027"
  schoolName?: string
}

export const StaffInviteEmail: React.FC<StaffInviteEmailProps> = ({
  jmeno,
  inviteUrl,
  platiDo,
  schoolName = 'ZŠ Vilekula Teplice',
}) => (
  <Html lang="cs" dir="ltr">
    <Head />
    <Preview>{`Pozvánka k nástupu do ${schoolName}`}</Preview>
    <Body style={s.body}>
      <Container style={s.wrapper}>
        <Section style={s.header}>
          <Text style={s.schoolLabel}>{schoolName}</Text>
          <Text style={s.headerSub}>Pozvánka k nástupu</Text>
        </Section>

        <Section style={s.content}>
          <Heading as="h1" style={s.title}>Vítejte v týmu</Heading>
          <Text style={s.bodyText}>Dobrý den, {jmeno},</Text>
          <Text style={s.bodyText}>
            těšíme se na spolupráci. Než nastoupíte, vyplňte prosím v informačním systému školy
            Nilsson osobní dotazník zaměstnance. Z něj připravíme podklady pro mzdovou účetní
            a pracovní smlouvu.
          </Text>

          <Section style={s.buttonWrapper}>
            <Button href={inviteUrl} style={s.button}>Otevřít pozvánku</Button>
          </Section>

          <Text style={s.mutedText}>
            Přihlásíte se jednorázovým kódem, který vám pošleme na tento e-mail. Pozvánka platí
            do {platiDo}.
          </Text>

          <Hr style={s.divider} />

          <Text style={s.mutedText}>
            Pokud tlačítko nefunguje, zkopírujte odkaz do prohlížeče:
            <br />
            {inviteUrl}
          </Text>
        </Section>

        <Section style={s.footer}>
          <Text style={s.footerText}>
            Pokud si myslíte, že jste tento e-mail dostali omylem, kontaktujte prosím školu.
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export default StaffInviteEmail

const c = {
  forest: '#2d6a4f',
  sand: '#f8f4ef',
  bark: '#5c4a37',
  muted: '#7f6e5c',
  divider: '#d4c5b5',
  white: '#ffffff',
}

const s: Record<string, React.CSSProperties> = {
  body: { backgroundColor: c.sand, fontFamily: '"Georgia", "Times New Roman", serif', margin: 0, padding: '24px 0' },
  wrapper: { maxWidth: '600px', margin: '0 auto', backgroundColor: c.white, borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' },
  header: { backgroundColor: c.forest, padding: '28px 36px 24px', textAlign: 'center' },
  schoolLabel: { color: c.white, fontSize: '22px', fontWeight: 'bold', margin: '0 0 4px', letterSpacing: '0.03em' },
  headerSub: { color: 'rgba(255,255,255,0.80)', fontSize: '14px', margin: 0 },
  content: { padding: '32px 36px 20px' },
  title: { color: c.bark, fontSize: '24px', fontWeight: 'bold', margin: '0 0 20px', lineHeight: '1.3' },
  bodyText: { color: c.bark, fontSize: '16px', lineHeight: '1.7', margin: '0 0 16px' },
  buttonWrapper: { textAlign: 'center', margin: '28px 0' },
  button: { backgroundColor: c.forest, borderRadius: '6px', color: c.white, fontSize: '16px', fontWeight: 'bold', textDecoration: 'none', padding: '14px 32px', display: 'inline-block' },
  mutedText: { color: c.muted, fontSize: '13px', lineHeight: '1.6', margin: '0 0 8px', wordBreak: 'break-all' },
  divider: { borderColor: c.divider, margin: '24px 0 16px' },
  footer: { backgroundColor: '#f0ebe4', padding: '20px 36px', borderTop: `1px solid ${c.divider}` },
  footerText: { color: c.muted, fontSize: '13px', margin: '0 0 6px', lineHeight: '1.5' },
}
