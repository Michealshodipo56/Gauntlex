type SocialAccount = {
  provider?: string;
  imageUrl?: string;
};

type ProfileUser = {
  imageUrl?: string;
  externalAccounts?: SocialAccount[];
} | null | undefined;

/** Use the Clerk profile photo first so a user-uploaded picture is not overwritten by a social avatar. */
export function getProfileImage(user: ProfileUser): string {
  if (!user) return "";
  if (user.imageUrl) return user.imageUrl;
  const socialPhoto = user.externalAccounts?.find((account) => {
    const provider = account.provider?.toLowerCase() || "";
    return Boolean(account.imageUrl) && (provider.includes("google") || provider.includes("github"));
  })?.imageUrl;
  return socialPhoto || "";
}
