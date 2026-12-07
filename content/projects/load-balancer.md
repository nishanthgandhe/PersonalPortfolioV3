---
title: Load balancer
summary: A C++ simulation of a web traffic switch with a firewall and two load balancers that add and remove servers as their queues grow and shrink.
date: Spring 2026
order: 10
featured: false
stack: [C++, Make]
links:
  - { label: GitHub, href: "https://github.com/ngandhe-school/CSCE312_project3_loadBalancer" }
diagram: { figure: "Fig. 11", caption: "the path of one request" }
---
## The problem

A website's traffic doesn't arrive at a steady rate. Too few servers and requests pile up; too many and you're paying for machines that sit idle. For CSCE 312 at Texas A&M, I built a simulation of how a load balancer handles that.

## What I built

A clock-driven simulation in C++. Every cycle, a **switch** may generate a new request with a random source IP, destination IP, job type and processing time.

- **Firewall:** the switch drops any request whose source IP falls in a blocked range (192.168.0.0 to 192.168.255.255 by default) and counts what it rejects.
- **Routing:** processing jobs go to one load balancer and streaming jobs to another, so each kind of traffic scales on its own.
- **Load balancers:** each keeps a first-in, first-out queue and a pool of web servers, handing queued requests to idle servers every cycle.
- **Autoscaling:** a balancer adds a server when its queue grows past 80 requests per server and removes one when it drops below 50, with a cooldown (25 cycles by default) between changes so it doesn't flap.

Everything is tunable from a config file: task times, the cooldown, how often requests arrive and the blocked IP range. Each run writes a log and a summary for both balancers: requests completed, scale-ups and scale-downs, the peak queue size and how many requests the firewall rejected.
