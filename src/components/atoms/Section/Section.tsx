import { twMerge } from "tailwind-merge";

type SectionProps = React.ComponentPropsWithoutRef<"section">;

const Section = ({ className = "", children, ...otherProps }: SectionProps) => {
	return (
		<section
			className={twMerge(
				"p-4 rounded-lg h-dvh flex flex-col justify-center",
				className,
			)}
			{...otherProps}
		>
			<div>{children}</div>
		</section>
	);
};

export { Section, type SectionProps };
