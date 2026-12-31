// emails/RegistracniCisloEmail.tsx
// Potvrzení přijaté žádosti o zápis s registračním číslem uchazeče. Paleta
// shodná s emails/GuardianInviteEmail.tsx.

import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from '@react-email/components'
import * as React from 'react'

interface Props {
  childName: string
  registracniCislo: string
  stavUrl: string
  schoolName?: string
}

export function RegistracniCisloEmail({
  childName, registracniCislo, stavUrl, schoolName = 'ZŠ Vilekula Teplice',
}: Props) {
  return (
    <Html lang="cs" dir="ltr">
      <Head />
      <Preview>{`Registrační číslo k zápisu: ${registracniCislo}`}</Preview>
      <Body style={styles.body}>
        <Container style={styles.wrapper}>
          <Section style={styles.header}>
            <Text style={styles.schoolLabel}>{schoolName}</Text>
          </Section>
          <Section style={styles.content}>
            <Heading as="h1" style={styles.title}>Registrační číslo k zápisu</Heading>
            <Text style={styles.text}>Dobrý den,</Text>
            <Text style={styles.text}>
              přijali jsme žádost o zápis dítěte <strong>{childName}</strong>. Její registrační číslo je:
            </Text>
            <Text style={styles.cislo}>{registracniCislo}</Text>
            <Text style={styles.text}>
              Číslo si prosím uschovejte. Seznam přijatých dětí zveřejníme pod registračními čísly, beze jmen.
            </Text>
            <Section style={{ textAlign: 'center', margin: '28px 0' }}>
              <Button href={stavUrl} style={styles.button}>Zobrazit žádost</Button>
            </Section>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

const styles: Record<string, React.CSSProperties> = {
  body: { backgroundColor: '#f8f4ef', fontFamily: '"Georgia", "Times New Roman", serif', margin: 0, padding: '24px 0' },
  wrapper: { maxWidth: '600px', margin: '0 auto', backgroundColor: '#ffffff', borderRadius: '8px', overflow: 'hidden' },
  header: { backgroundColor: '#2d6a4f', padding: '24px 36px', textAlign: 'center' },
  schoolLabel: { color: '#ffffff', fontSize: '22px', fontWeight: 'bold', margin: 0 },
  content: { padding: '32px 36px 20px' },
  title: { color: '#5c4a37', fontSize: '24px', margin: '0 0 20px' },
  text: { color: '#5c4a37', fontSize: '16px', lineHeight: '1.7', margin: '0 0 16px' },
  cislo: {
    color: '#2d6a4f', backgroundColor: '#d8f3dc', borderRadius: '8px', fontSize: '32px', fontWeight: 'bold',
    letterSpacing: '0.12em', textAlign: 'center', padding: '16px', margin: '0 0 16px',
  },
  button: {
    backgroundColor: '#2d6a4f', borderRadius: '6px', color: '#ffffff', fontSize: '16px', fontWeight: 'bold',
    textDecoration: 'none', padding: '14px 32px', display: 'inline-block',
  },
}
