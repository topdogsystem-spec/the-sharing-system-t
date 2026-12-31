/**
 * The "Bundle Message" a rep types in the share footer is stored on the share
 * link's `title` column. The footer's counter and the server validators both
 * read this one cap, so the two can never disagree about the limit.
 */
export const BUNDLE_MESSAGE_LIMIT = 100;
