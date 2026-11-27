import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Clock, MapPin, ChevronLeft, ChevronRight } from 'lucide-react';
import { subscribeEvents, EventItem } from '../lib/eventService';

export default function Events() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [activePhotoIdx, setActivePhotoIdx] = useState<Record<string, number>>({});

  useEffect(() => {
    const unsub = subscribeEvents((list) => {
      setEvents(list);
    });
    return () => unsub();
  }, []);

  return (
    <section id="events" className="py-16 lg:py-24 bg-white border-y border-gray-200/60">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-8 lg:text-center"
        >
          <span className="text-[11px] sm:text-[12px] font-semibold text-accent tracking-widest uppercase mb-3 block">
            Іс-шаралар
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-[36px] font-display font-semibold text-gray-900 leading-tight tracking-tight">
            Алдағы кездесулер
          </h2>
        </motion.div>

        {/* Events Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {events.map((event, idx) => {
            const ContentWrapper = event.link ? 'a' : 'div';
            return (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="group bg-[#faf8f5] rounded-xl sm:rounded-2xl overflow-hidden border border-gray-200/80 hover:border-accent/40 hover:shadow-xl transition-all duration-300 flex flex-col h-full cursor-pointer"
              >
                <ContentWrapper 
                  href={event.link} 
                  target={event.link ? '_blank' : undefined} 
                  rel={event.link ? 'noopener noreferrer' : undefined}
                  className="flex flex-col h-full"
                >
                  {/* Image */}
                  {(() => {
                    const photos = event.images?.length ? event.images : [event.image];
                    const currentIdx = activePhotoIdx[event.id] || 0;
                    const currentSrc = photos[currentIdx] || event.image;
                    return (
                      <div className="relative overflow-hidden aspect-square sm:aspect-[4/5] object-cover bg-gray-100">
                        <img
                          src={currentSrc}
                          alt={event.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                        {photos.length > 1 && (
                          <>
                            <span className="absolute top-2 right-2 bg-black/60 backdrop-blur-xs text-white text-[10px] font-medium px-2 py-0.5 rounded-full">
                              {currentIdx + 1}/{photos.length}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setActivePhotoIdx((prev) => ({
                                  ...prev,
                                  [event.id]: (currentIdx - 1 + photos.length) % photos.length,
                                }));
                              }}
                              className="absolute left-1.5 top-1/2 -translate-y-1/2 p-1 rounded-full bg-black/50 hover:bg-black/75 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                              aria-label="Алдыңғы фото"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setActivePhotoIdx((prev) => ({
                                  ...prev,
                                  [event.id]: (currentIdx + 1) % photos.length,
                                }));
                              }}
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-full bg-black/50 hover:bg-black/75 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                              aria-label="Келесі фото"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* Content */}
                  <div className="flex flex-col flex-1 p-3 sm:p-5">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2 sm:mb-3 text-[10px] sm:text-[11px] font-medium text-gray-500">
                      <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded-md border border-gray-200/80 shadow-xs">
                        <Calendar className="w-3 h-3 text-accent" />
                        {event.date}
                      </div>
                      {event.time && (
                        <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded-md border border-gray-200/80 shadow-xs">
                          <Clock className="w-3 h-3 text-accent" />
                          {event.time}
                        </div>
                      )}
                    </div>
                    <h3 className="text-[14px] sm:text-[16px] font-display font-semibold tracking-tight text-gray-900 leading-snug group-hover:text-accent transition-colors">
                      {event.title}
                    </h3>
                    {event.author && (
                      <p className="text-[11px] sm:text-[13px] text-gray-500 font-light mt-1.5 leading-relaxed line-clamp-2">
                        {event.author}
                      </p>
                    )}
                    {event.location && (
                      <div className="flex items-center gap-1 text-[11px] text-gray-400 mt-2">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{event.location}</span>
                      </div>
                    )}
                    
                    {event.link && (
                      <div className="mt-auto pt-4 w-full">
                        <span className="inline-flex w-full items-center justify-center px-4 py-2 bg-gray-900 text-white text-[12px] font-medium rounded-lg group-hover:bg-accent transition-colors">
                          Сайтқа өту
                        </span>
                      </div>
                    )}
                  </div>
                </ContentWrapper>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
