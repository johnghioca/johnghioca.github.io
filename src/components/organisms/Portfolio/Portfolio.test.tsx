import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const {
	gsapKillTweensOf,
	gsapSet,
	gsapTo,
	gsapTimeline,
	timelineTo,
	createTrigger,
} = vi.hoisted(() => {
	const timeline = { to: vi.fn() };
	timeline.to.mockReturnValue(timeline);

	return {
		gsapKillTweensOf: vi.fn(),
		gsapSet: vi.fn(),
		gsapTo: vi.fn(),
		gsapTimeline: vi.fn<(options: { onComplete: () => void }) => object>(
			() => timeline,
		),
		timelineTo: timeline.to,
		createTrigger: vi.fn(),
	};
});

vi.mock("gsap", () => ({
	default: {
		registerPlugin: vi.fn(),
		killTweensOf: gsapKillTweensOf,
		set: gsapSet,
		to: gsapTo,
		timeline: gsapTimeline,
	},
}));

vi.mock("gsap/ScrollTrigger", () => ({
	ScrollTrigger: { create: createTrigger },
}));

vi.mock("@gsap/react", async () => {
	const { useLayoutEffect } = await import("react");

	return {
		useGSAP: (
			callback: (
				context: unknown,
				contextSafe: <T>(handler: T) => T,
			) => undefined | (() => void),
			config: { dependencies?: unknown[] },
		) => {
			/* eslint-disable react-hooks/exhaustive-deps */
			useLayoutEffect(
				() => callback({}, (handler) => handler),
				config.dependencies,
			);
			/* eslint-enable react-hooks/exhaustive-deps */
		},
	};
});

import { Portfolio } from "./Portfolio";

beforeEach(() => {
	vi.clearAllMocks();
});

afterEach(cleanup);

const renderPortfolio = (cards = ["a", "b", "c"]) => {
	render(<Portfolio id="portfolio" title="PORTFOLIO" cards={cards} />);
	const stack = screen.getByTestId("portfolio-card-stack");
	Object.defineProperty(stack, "clientWidth", { value: 1100 });
	return stack;
};

const getCard = (name: string) =>
	screen.getByLabelText<HTMLButtonElement>(`${name} portfolio card`);

const scrollTo = (isActive: boolean) =>
	createTrigger.mock.calls[0][0].onToggle({ isActive });

const lastTween = (name: string) =>
	[...gsapTo.mock.calls]
		.reverse()
		.find(([target]) => target === getCard(name))?.[1];

// With jsdom's zero-sized rect, clientX is the distance from the stack's center.
const movePointer = (target: Element, clientX: number) => {
	const event = new MouseEvent("pointermove", { bubbles: true, clientX });
	Object.defineProperty(event, "pointerType", { value: "mouse" });
	fireEvent(target, event);
};

const finishExit = (index: number) =>
	gsapTimeline.mock.calls[index][0].onComplete();

test("renders accessible cards in an initial staggered deck", () => {
	renderPortfolio(["a", "b", "c", "d", "e"]);

	const heading = screen.getByRole("heading", { name: "PORTFOLIO" });
	expect(heading.className).toContain("pt-12");
	expect(heading.className).toContain("pb-12");
	expect(screen.getAllByRole("button")).toHaveLength(5);

	const base = { x: 0, rotationX: 30, scale: 1 };
	expect(gsapSet.mock.calls.map(([, position]) => position)).toEqual([
		{ ...base, y: -0, rotation: -10, rotationY: -1 },
		{ ...base, y: -1, rotation: 7, rotationY: 0.7 },
		{ ...base, y: -2, rotation: 4, rotationY: 0.4 },
		{ ...base, y: -3, rotation: 1, rotationY: 0.1 },
		{ ...base, y: -4, rotation: -2, rotationY: -0.2 },
	]);
});

test("fans when scrolled into view and stacks when scrolled away", () => {
	const stack = renderPortfolio();
	expect(createTrigger).toHaveBeenCalledWith(
		expect.objectContaining({
			trigger: stack.closest("section"),
			start: "top 60%",
			end: "bottom 40%",
		}),
	);

	fireEvent.mouseEnter(stack);
	expect(gsapTo).not.toHaveBeenCalled();

	scrollTo(true);
	expect(lastTween("a")).toMatchObject({
		x: -42,
		rotation: -5,
		ease: "back.out(1.4)",
	});
	expect(lastTween("c")).toMatchObject({ x: 42, rotation: 5 });

	scrollTo(false);
	expect(lastTween("a")).toMatchObject({ x: 0, ease: "power1.inOut" });
});

test("fans on refresh when the section is already in view", () => {
	renderPortfolio();

	createTrigger.mock.calls[0][0].onRefresh({ isActive: true });

	expect(lastTween("c")).toMatchObject({ x: 42 });
});

test("raises the card at the pointer's position, then restores it", () => {
	const stack = renderPortfolio();
	scrollTo(true);

	// The event target is "c", but the pointer is over the visible strip of "a".
	movePointer(getCard("c"), -150);
	expect(lastTween("a")).toMatchObject({ scale: 1.08, rotationX: 0 });
	expect(gsapSet).toHaveBeenCalledWith(getCard("a"), { zIndex: 4 });

	fireEvent.pointerLeave(stack);
	expect(lastTween("a")).toMatchObject({ scale: 1, rotationX: 30 });
});

test("raises a keyboard-focused card and moves focus after activating it", () => {
	renderPortfolio();
	scrollTo(true);
	const card = getCard("c");
	vi.spyOn(card, "matches").mockReturnValue(true);

	card.focus();
	expect(lastTween("c")).toMatchObject({ scale: 1.08 });

	fireEvent.click(card, { detail: 0 });
	expect(document.activeElement).toBe(getCard("b"));
});

test("accepts rapid clicks and redeals after the last card lands", () => {
	renderPortfolio();
	scrollTo(true);

	for (const name of ["c", "b", "a"]) {
		fireEvent.click(getCard(name), { detail: 1 });
		expect(getCard(name).disabled).toBe(true);
		expect(gsapKillTweensOf).toHaveBeenCalledWith(getCard(name));
	}

	expect(gsapTimeline).toHaveBeenCalledTimes(3);
	expect(gsapTimeline.mock.calls[0][0]).not.toHaveProperty("delay");
	expect(timelineTo).toHaveBeenCalledWith(
		getCard("c"),
		expect.objectContaining({ y: 450, duration: 0.576 }),
	);

	gsapTo.mockClear();
	finishExit(0);
	finishExit(1);
	expect(gsapTo).not.toHaveBeenCalled();

	finishExit(2);
	expect(gsapTo).toHaveBeenCalledTimes(3);
	expect(lastTween("c")).toMatchObject({ x: 42, autoAlpha: 1, delay: 0.1 });
	for (const name of ["a", "b", "c"]) {
		expect(getCard(name).disabled).toBe(false);
	}
});
