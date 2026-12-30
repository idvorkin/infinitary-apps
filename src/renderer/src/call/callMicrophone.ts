import * as m from "@shared/i18n/messages.generated";
import { useEffect, useState } from "react";
import { z } from "zod";
import { create } from "zustand";

/**
 * Which microphone a call listens to (docs/live-voice/the-microphone.md):
 * the computer's input, or the one the person picked in the call's row or in
 * Settings.
 */

const choiceSchema = z.strictObject({ id: z.string().min(1), label: z.string() });
export type MicrophoneChoice = z.infer<typeof choiceSchema>;

/**
 * Kept in this window's own storage and in no setting of the home's: a
 * device's id is made for this app on this computer and names nothing
 * anywhere else. Every page of the program reads the same storage.
 */
const KEY = "infinitary.callMicrophone";

function windowStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function kept(): MicrophoneChoice | null {
  try {
    return choiceSchema.safeParse(JSON.parse(windowStorage()?.getItem(KEY) ?? "null")).data ?? null;
  } catch {
    return null;
  }
}

/** The microphone picked for calls on this computer, or null for the computer's input. */
export const useMicrophoneChoice = create<{ choice: MicrophoneChoice | null }>(() => ({
  choice: kept(),
}));

// A pick in another page of the program, which may not be the one holding the call.
globalThis.addEventListener?.("storage", (event) => {
  if (event.key === KEY) useMicrophoneChoice.setState({ choice: kept() });
});

export function pickMicrophone(choice: MicrophoneChoice | null): void {
  try {
    if (choice) windowStorage()?.setItem(KEY, JSON.stringify(choice));
    else windowStorage()?.removeItem(KEY);
  } catch {
    // Storage that takes nothing costs the next start's memory of the pick alone.
  }
  useMicrophoneChoice.setState({ choice });
}

/** The browser's stand-in for whichever input the computer uses now. */
const DEFAULT_ID = "default";
/** Its stand-ins, which name no device of their own; Windows has the second. */
const STAND_INS = new Set(["", DEFAULT_ID, "communications"]);

type Input = Pick<MediaDeviceInfo, "deviceId" | "groupId" | "label">;

export async function microphones(): Promise<Input[]> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === "audioinput");
}

/** A microphone to open: `id` null opens the computer's input. */
export type WantedMicrophone = {
  id: string | null;
  /** Differs whenever the device behind it does: the computer's input keeps its id as it moves. */
  key: string;
};

const wanted = (id: string | null, { deviceId, groupId, label }: Input): WantedMicrophone => ({
  id,
  key: JSON.stringify([deviceId, groupId, label]),
});

/** The microphones a call tries, best first: the picked one while it is connected, then the computer's input. */
export function wantedMicrophones(
  inputs: readonly Input[],
  choice: MicrophoneChoice | null,
): WantedMicrophone[] {
  const picked = inputs.find(({ deviceId }) => deviceId === choice?.id);
  const usual = inputs.find(({ deviceId }) => deviceId === DEFAULT_ID) ?? inputs[0];
  return [
    ...(picked ? [wanted(picked.deviceId, picked)] : []),
    ...(usual ? [wanted(null, usual)] : []),
  ];
}

/** The value a list of microphones holds for the computer's input. */
export const COMPUTER_INPUT = "";

export type MicrophoneOption = { id: string; label: string };

/**
 * What a list offers: the computer's input by its name now, every microphone,
 * and a picked one that is not connected. Until the browser names the inputs
 * (`inputs` null, or without ids where it may not), a pick keeps its bare name:
 * whether it is connected is not known.
 */
export function microphoneOptions(
  inputs: readonly Input[] | null,
  choice: MicrophoneChoice | null,
  unnamed: (number: number) => string,
): MicrophoneOption[] {
  const listed = inputs ?? [];
  const named = inputs?.every(({ deviceId }) => deviceId !== "");
  const real = listed.filter(({ deviceId }) => !STAND_INS.has(deviceId));
  const usual = listed.find(({ deviceId }) => deviceId === DEFAULT_ID);
  const name = usual?.groupId && real.find(({ groupId }) => groupId === usual.groupId)?.label;
  return [
    { id: COMPUTER_INPUT, label: name ? m.uiCallMicDefaultNamed({ name }) : m.uiCallMicDefault() },
    ...real.map(({ deviceId, label }, i) => ({ id: deviceId, label: label || unnamed(i + 1) })),
    ...(choice && !real.some(({ deviceId }) => deviceId === choice.id)
      ? [{ id: choice.id, label: named ? m.uiCallMicGone({ name: choice.label }) : choice.label }]
      : []),
  ];
}

/** This computer's inputs, read again whenever one comes, goes or becomes the computer's own; null until read. */
export function useMicrophones(): readonly Input[] | null {
  const [inputs, setInputs] = useState<readonly Input[] | null>(null);
  useEffect(() => {
    // A window drawn without devices, as a test draws it, lists none.
    const { mediaDevices } = navigator;
    if (!mediaDevices) return;
    let live = true;
    const read = () =>
      void microphones().then(
        (next) => live && setInputs(next),
        () => {},
      );
    read();
    mediaDevices.addEventListener("devicechange", read);
    return () => {
      live = false;
      mediaDevices.removeEventListener("devicechange", read);
    };
  }, []);
  return inputs;
}
