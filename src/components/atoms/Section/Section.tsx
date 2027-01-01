import { twMerge } from "tailwind-merge";

type SectionProps = React.ComponentPropsWithoutRef<"section">;

const Section = ({ className = "", children, ...otherProps }: SectionProps) => {
	return (
		<section
			className={twMerge(
				"py-4 min-h-screen supports-[min-height:100svh]:min-h-svh flex flex-col justify-center",
				className,
			)}
			{...otherProps}
		>
			<div>{children}</div>
		</section>
	);
};

export { Section, type SectionProps };
