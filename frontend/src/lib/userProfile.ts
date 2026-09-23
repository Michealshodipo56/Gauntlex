type SocialAccount = {
  provider?: string;
  imageUrl?: string;
};

type ProfileUser = {
  imageUrl?: string;
  externalAccounts?: SocialAccount[];
} | null | undefined;

/** Prefer the photo supplied by Google or GitHub over a generated account avatar. */
export function getProfileImage(user: ProfileUser): string {
  if (!user) return "";
  const socialPhoto = user.externalAccounts?.find((account) => {
    const provider = account.provider?.toLowerCase() || "";
    return Boolean(account.imageUrl) && (provider.includes("google") || provider.includes("github"));
  })?.imageUrl;
  return socialPhoto || user.imageUrl || "";
}
