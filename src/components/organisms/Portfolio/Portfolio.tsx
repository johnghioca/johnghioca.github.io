import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { Heading } from "@/components/atoms/Heading";
import { Section } from "@/components/atoms/Section";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const CARD_WIDTH = 250;
const MAX_FAN_SPACING = 42;
const HOVER_SCALE = 1.08;
const FALL_DURATION = 0.576;
const FADE_DURATION = 0.144;
const DECK_RETURN_STAGGER = 0.05;

type PortfolioProps = {
	id: string;
	title: string;
	cards: string[];
};

const getSpacing = (container: HTMLElement, total: number) =>
	total > 1
		? Math.max(
				0,
				Math.min(
					MAX_FAN_SPACING,
					(container.clientWidth - CARD_WIDTH) / (total - 1),
				),
			)
		: 0;

const Portfolio = ({ id, title, cards }: PortfolioProps) => {
	const containerRef = useRef<HTMLFieldSetElement>(null);

	useGSAP(
		(_, contextSafe) => {
			const container = containerRef.current;
			if (!container || !contextSafe) return;

			const elements = Array.from(
				container.querySelectorAll<HTMLButtonElement>("[data-portfolio-card]"),
			);
			const total = elements.length;
			const center = (total - 1) / 2;
			const rotationStep = total > 1 ? Math.min(5, 28 / (total - 1)) : 0;
			const dismissed = new Set<number>();
			let fanned = false;
			let active: number | null = null;
			let falling = 0;

			for (const element of elements) element.disabled = false;

			const getPosition = (index: number) => {
				if (!fanned) {
					const rotation = -10 + ((index * 37) % 20);
					return {
						x: 0,
						y: -index,
						rotation,
						rotationX: 30,
						rotationY: rotation / 10,
						scale: 1,
					};
				}

				const isActive = index === active;
				return {
					x: (index - center) * getSpacing(container, total),
					y: 0,
					rotation: (index - center) * rotationStep,
					// Only grow on hover. Moving the card away from the pointer causes flicker.
					rotationX: isActive ? 0 : 30,
					rotationY: 0,
					scale: isActive ? HOVER_SCALE : 1,
				};
			};

			const layout = (duration = fanned ? 0.5 : 0.3, ease = "power2.out") => {
				elements.forEach((element, index) => {
					if (dismissed.has(index)) return;

					gsap.set(element, {
						zIndex: fanned && index === active ? total + 1 : index + 1,
					});
					gsap.to(element, {
						...getPosition(index),
						duration,
						ease,
						overwrite: "auto",
					});
				});
			};

			const setActive = (index: number | null) => {
				if (index === active) return;
				active = index;
				if (fanned) layout(0.2);
			};

			// Pick by horizontal position, so a raised card doesn't block its neighbors.
			const pickCard = (clientX: number) => {
				const rect = container.getBoundingClientRect();
				const pointerX = clientX - (rect.left + rect.width / 2);
				const spacing = getSpacing(container, total);
				let picked: number | null = null;

				for (let index = 0; index < total; index++) {
					const left = (index - center) * spacing - CARD_WIDTH / 2;
					if (
						!dismissed.has(index) &&
						pointerX >= left &&
						pointerX <= left + CARD_WIDTH
					) {
						picked = index;
					}
				}
				return picked;
			};

			const getCard = (target: EventTarget | null) =>
				target instanceof Element
					? target.closest<HTMLButtonElement>("[data-portfolio-card]")
					: null;

			const redeal = contextSafe(() => {
				dismissed.clear();
				active = null;

				elements.forEach((element, index) => {
					element.disabled = false;
					gsap.set(element, {
						x: 0,
						y: 450,
						rotation: 0,
						zIndex: index + 1,
						pointerEvents: "auto",
					});
					gsap.to(element, {
						...getPosition(index),
						autoAlpha: 1,
						delay: index * DECK_RETURN_STAGGER,
						duration: 0.4,
						ease: "power2.out",
						overwrite: "auto",
					});
				});
			});

			const handlePointerMove = contextSafe((event: PointerEvent) => {
				const card = getCard(event.target);
				if (event.pointerType !== "mouse" || !card) return;

				setActive(pickCard(event.clientX) ?? elements.indexOf(card));
			});

			const handlePointerLeave = contextSafe(() => setActive(null));

			const handleFocusIn = contextSafe((event: FocusEvent) => {
				const card = getCard(event.target);
				if (card?.matches(":focus-visible")) {
					setActive(elements.indexOf(card));
				}
			});

			const handleFocusOut = contextSafe((event: FocusEvent) => {
				if (!container.contains(event.relatedTarget as Node | null)) {
					setActive(null);
				}
			});

			const handleClick = contextSafe((event: MouseEvent) => {
				const card = getCard(event.target);
				if (!card) return;

				const index = elements.indexOf(card);
				if (dismissed.has(index)) return;

				dismissed.add(index);
				falling += 1;
				if (active === index) active = null;

				// Keyboard activation: move focus to the next card on top.
				if (event.detail === 0) {
					[...elements]
						.reverse()
						.find((el) => !dismissed.has(elements.indexOf(el)))
						?.focus();
				}
				card.disabled = true;

				gsap.killTweensOf(card);
				gsap.set(card, {
					zIndex: total + 1 + dismissed.size,
					pointerEvents: "none",
				});
				gsap
					.timeline({
						onComplete: contextSafe(() => {
							falling -= 1;
							if (falling === 0 && dismissed.size === total) redeal();
						}),
					})
					.to(card, {
						y: 450,
						rotation: 0,
						rotationX: 30,
						rotationY: 0,
						scale: 1,
						duration: FALL_DURATION,
						ease: "power2.in",
					})
					.to(
						card,
						{ autoAlpha: 0, duration: FADE_DURATION, ease: "none" },
						FALL_DURATION * 0.75,
					);

				// Raise the card now under a stationary mouse.
				if (event.detail > 0) setActive(pickCard(event.clientX));
			});

			elements.forEach((element, index) => {
				gsap.set(element, getPosition(index));
			});

			const setFanned = contextSafe((next: boolean) => {
				fanned = next;
				layout(undefined, next ? "back.out(1.4)" : "power1.inOut");
			});

			ScrollTrigger.create({
				trigger: container.closest("section") ?? container,
				start: "top 60%",
				end: "bottom 40%",
				onToggle: (self) => setFanned(self.isActive),
				// Covers loading mid-page and recalculates spacing on resize.
				onRefresh: (self) => setFanned(self.isActive),
			});

			container.addEventListener("pointermove", handlePointerMove);
			container.addEventListener("pointerleave", handlePointerLeave);
			container.addEventListener("focusin", handleFocusIn);
			container.addEventListener("focusout", handleFocusOut);
			container.addEventListener("click", handleClick);

			return () => {
				container.removeEventListener("pointermove", handlePointerMove);
				container.removeEventListener("pointerleave", handlePointerLeave);
				container.removeEventListener("focusin", handleFocusIn);
				container.removeEventListener("focusout", handleFocusOut);
				container.removeEventListener("click", handleClick);
			};
		},
		{
			dependencies: [cards.join("|")],
			revertOnUpdate: true,
			scope: containerRef,
		},
	);

	return (
		<Section
			id={id}
			className="relative block scroll-mt-32 h-dvh justify-start"
		>
			<Heading className="relative z-30 pt-12 pb-12 text-center">
				{title}
			</Heading>

			<fieldset
				className="absolute inset-x-3 top-[calc(50%-8rem)] bottom-auto m-0 flex h-87.5 min-w-0 -translate-y-1/2 items-center justify-center overflow-visible border-0 p-0"
				data-testid="portfolio-card-stack"
				ref={containerRef}
			>
				<legend className="sr-only">Portfolio card stack</legend>
				{cards.map((name, index) => (
					<button
						className="absolute flex h-87.5 w-62.5 cursor-pointer touch-manipulation appearance-none items-center justify-center rounded-[10px] border-0 bg-white bg-size-[80%] bg-center bg-no-repeat p-0 shadow-xl will-change-[transform,opacity] focus-visible:[outline:3px_solid_#00a0dc] focus-visible:outline-offset-4"
						data-portfolio-card
						key={name}
						type="button"
						aria-label={`${name.replaceAll("-", " ")} portfolio card`}
						style={{
							backgroundImage: `url(/images/${name}.svg)`,
							zIndex: index + 1,
						}}
					/>
				))}
			</fieldset>
		</Section>
	);
};

export { Portfolio, type PortfolioProps };
