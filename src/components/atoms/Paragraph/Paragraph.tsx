import { twMerge } from "tailwind-merge";

type ParagraphProps = React.ComponentPropsWithoutRef<"p">;

const Paragraph = ({
	className = "",
	children,
	...otherProps
}: ParagraphProps) => {
	return (
		<p
			className={twMerge("md:text-2xl md:leading-10", className)}
			{...otherProps}
		>
			{children}
		</p>
	);
};

export { Paragraph, type ParagraphProps };
