export default function BrandMark({
  name,
  href = "/",
  className = "",
}: {
  name: string;
  href?: string;
  className?: string;
}) {
  const normal = name.toLowerCase();
  return (
    <a className={`logo ${className}`} href={href} aria-label={`${name} home`}>
      {normal === "jaintoyss" ? (
        <>
          jain<span>toyss</span>
        </>
      ) : normal === "jaintoys" ? (
        <>
          jain<span>toys</span>
        </>
      ) : (
        name
      )}
      <i />
    </a>
  );
}
