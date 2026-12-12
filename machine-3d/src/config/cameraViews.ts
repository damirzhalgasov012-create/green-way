export type ViewId = 'orbit' | 'front' | 'side' | 'top' | 'internal';

export interface CameraPreset {
  id: ViewId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<ViewId, CameraPreset> = {
  orbit: { id: 'orbit', label: 'Free Orbit', position: [5.2, 3.9, 6.2], target: [0, 1.75, 0] },
  front: { id: 'front', label: 'Front', position: [0, 2.0, 7.4], target: [0, 1.8, 0] },
  side: { id: 'side', label: 'Side', position: [7.4, 2.1, 0.0], target: [0, 1.8, 0] },
  top: { id: 'top', label: 'Top', position: [0, 8.6, 0.6], target: [0, 1.6, 0] },
  internal: { id: 'internal', label: 'Internal', position: [0.2, 2.95, 3.4], target: [-0.25, 1.85, 0.05] },
};

export const VIEW_ORDER: ViewId[] = ['orbit', 'front', 'side', 'top', 'internal'];
