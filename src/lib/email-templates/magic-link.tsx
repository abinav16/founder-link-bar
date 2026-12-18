import { EmailBrand, EmailSignoff, emailStyles } from './layout';
import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components'

interface MagicLinkEmailProps {
  siteName: string
  confirmationUrl: string
  token?: string
}

export const MagicLinkEmail = ({
  siteName,
  confirmationUrl,
  token,
}: MagicLinkEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your login link for {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <EmailBrand />
        <Heading style={h1}>Your login link</Heading>
        <Text style={text}>
          Click the button below to log in to {siteName}. This link will expire
          shortly.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Log In
        </Button>
        {token ? (
          <>
            <Text style={{ ...text, marginTop: '28px' }}>Asked for a code? Enter this one:</Text>
            <Text style={codeStyle}>{token}</Text>
          </>
        ) : null}
        <Text style={footer}>
          If you didn't request this link, you can safely ignore this email.
        </Text>
        <EmailSignoff />
      </Container>
    </Body>
  </Html>
)

export default MagicLinkEmail

const { main, container, h1, text, link, button, footer, codeStyle } = emailStyles;
