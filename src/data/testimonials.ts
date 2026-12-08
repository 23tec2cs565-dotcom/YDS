export interface Testimonial {
  id: string;
  name: string;
  role: string;
  quote: string;
  avatarUrl: string;
  rating?: number;
  location?: string;
  project?: string;
}

export const testimonials: Testimonial[] = [
  {
    id: "t1",
    name: "Arpit Agarwal",
    role: "Homeowner",
    quote: "Nikhil ji, everything came out really beautiful and elegant, thank you so much for all your efforts and to the team also.. looking forward to working in future also..",
    avatarUrl:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=512&auto=format&fit=crop",
    rating: 5,
    location: "New Light Colony, Tonk Road, Jaipur",
    project: "foyer"
  },
  {
    id: "t2",
    name: "Sanjay Choudhary",
    role: "Client",
    quote: "Great process, clear communication and beautiful finishes.",
    avatarUrl:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=512&auto=format&fit=crop",
    rating: 5,
    location: "Vaishali Nagar, Jaipur",
    project: "detailing-devils"
  },
  {
    id: "t3",
    name: "Riya Kapoor",
    role: "Interior Designer",
    quote: "Great process, clear communication and beautiful finishes.",
    avatarUrl:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=512&auto=format&fit=crop",
    rating: 5,
    location: "Jaipur"
  }
];

export default testimonials;
