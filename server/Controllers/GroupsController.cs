using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BaseWebApp.Server.Controllers;

[ApiController, Route("api/community/groups"), Authorize]
public class GroupsController(GroupService groups, GroupMeetupService meetups, GroupChatService chat) : ControllerBase
{
    private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<IActionResult> Search([FromQuery] string? search, [FromQuery] string? hobby, [FromQuery, Range(1, 100)] double radius = 25, [FromQuery] string sort = "recommended") =>
        Ok(await groups.SearchAsync(UserId, search, hobby, radius, sort));

    [HttpGet("mine")]
    public async Task<IActionResult> Mine() => Ok(await groups.SearchAsync(UserId, null, null, 100, "recommended", true));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => Ok(await groups.GetAsync(UserId, id));

    [HttpPost]
    public async Task<IActionResult> Create(CreateGroupRequest request) => Ok(await groups.CreateAsync(UserId, request));

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, GroupRequest request) => Ok(await groups.UpdateAsync(UserId, id, request));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) { await groups.DeleteAsync(UserId, id); return NoContent(); }

    [HttpPost("{id:int}/join")]
    public async Task<IActionResult> Join(int id) => Ok(await groups.JoinAsync(UserId, id));

    [HttpDelete("{id:int}/members/{memberId:int}")]
    public async Task<IActionResult> RemoveMember(int id, int memberId) { await groups.RemoveMemberAsync(UserId, id, memberId); return NoContent(); }

    [HttpPost("{id:int}/members/{memberId:int}/respond")]
    public async Task<IActionResult> DecideMembership(int id, int memberId, MembershipDecision request) => Ok(await groups.DecideMembershipAsync(UserId, id, memberId, request));

    [HttpGet("{id:int}/meetups")]
    public async Task<IActionResult> Meetups(int id) => Ok(await meetups.GetAsync(UserId, id));

    [HttpPost("{id:int}/meetups")]
    public async Task<IActionResult> ProposeTime(int id, TimeProposalRequest request) => Ok(await meetups.ProposeAsync(UserId, id, request));

    [HttpPost("{id:int}/meetups/{meetupId:int}/respond")]
    public async Task<IActionResult> DecideTime(int id, int meetupId, GroupMeetupDecision request) => Ok(await meetups.DecideAsync(UserId, id, meetupId, request));

    [HttpPut("{id:int}/meetups/{meetupId:int}/rsvp")]
    public async Task<IActionResult> Rsvp(int id, int meetupId, RsvpRequest request) => Ok(await meetups.RsvpAsync(UserId, id, meetupId, request));

    [HttpGet("{id:int}/messages")]
    public async Task<IActionResult> Messages(int id, [FromQuery, Range(0, int.MaxValue)] int afterId = 0, [FromQuery, Range(0, int.MaxValue)] int beforeId = 0) => Ok(await chat.GetAsync(UserId, id, afterId, beforeId));

    [EnableRateLimiting("chat"), HttpPost("{id:int}/messages")]
    public async Task<IActionResult> SendMessage(int id, MessageRequest request) => Ok(await chat.SendAsync(UserId, id, request));

    [HttpDelete("{id:int}/messages/{messageId:int}")]
    public async Task<IActionResult> DeleteMessage(int id, int messageId) { await chat.DeleteAsync(UserId, id, messageId); return NoContent(); }
}