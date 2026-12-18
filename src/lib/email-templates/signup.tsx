import { EmailBrand, EmailSignoff, emailStyles } from './layout';
import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from '@react-email/components'

interface SignupEmailProps {
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
  token?: string
}

export const SignupEmail = ({
  siteName,
  siteUrl,
  recipient,
  confirmationUrl,
  token,
}: SignupEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Confirm your email for {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <EmailBrand />
        <Heading style={h1}>Confirm your email</Heading>
        <Text style={text}>
          Thanks for signing up for{' '}
          <Link href={siteUrl} style={link}>
            <strong>{siteName}</strong>
          </Link>
          !
        </Text>
        <Text style={text}>
          Please confirm your email address (
          <Link href={`mailto:${recipient}`} style={link}>
            {recipient}
          </Link>
          ) by clicking the button below:
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Verify Email
        </Button>
        {token ? (
          <>
            <Text style={{ ...text, marginTop: '28px' }}>Asked for a code? Enter this one:</Text>
            <Text style={codeStyle}>{token}</Text>
          </>
        ) : null}
        <Text style={footer}>
          If you didn't create an account, you can safely ignore this email.
        </Text>
        <EmailSignoff />
      </Container>
    </Body>
  </Html>
)

export default SignupEmail

const { main, container, h1, text, link, button, footer, codeStyle } = emailStyles;
