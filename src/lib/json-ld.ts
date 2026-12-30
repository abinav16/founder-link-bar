/**
 * Text for a <script type="application/ld+json"> tag. "<" is escaped because an
 * answer that mentions "</script>" would otherwise end the tag early.
 */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
