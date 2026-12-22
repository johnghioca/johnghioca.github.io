import { twMerge } from "tailwind-merge";

type LabelProps = React.ComponentPropsWithoutRef<"label">;

const Label = ({
	className = "",
	children,
	htmlFor,
	...otherProps
}: LabelProps) => {
	return (
		<label
			className={twMerge(
				"block font-bold md:text-2xl md:font-normal md:leading-10",
				className,
			)}
			htmlFor={htmlFor}
			{...otherProps}
		>
			{children}
		</label>
	);
};

export { Label, type LabelProps };
