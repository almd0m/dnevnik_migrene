// Quick picks on the location screen (city centre coordinates).
export type Place = { name: string; latitude: number; longitude: number };

export const CITIES: Place[] = [
  { name: "Podgorica", latitude: 42.4411, longitude: 19.2636 },
  { name: "Nikšić", latitude: 42.7731, longitude: 18.9445 },
  { name: "Budva", latitude: 42.2864, longitude: 18.84 },
  { name: "Bar", latitude: 42.0931, longitude: 19.1003 },
  { name: "Pljevlja", latitude: 43.3567, longitude: 19.3584 },
  { name: "Herceg Novi", latitude: 42.4531, longitude: 18.5375 },
  { name: "Bijelo Polje", latitude: 43.0383, longitude: 19.7476 },
  { name: "Cetinje", latitude: 42.3906, longitude: 18.9142 },
];
